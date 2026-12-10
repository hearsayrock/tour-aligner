import assert from 'node:assert/strict'

// Runs inside event-access.mjs with the same booking triggers and profile policies.
export async function checkEventApplications({ db, rows, value, as, id, venue, venueOwner, band, artist, declinedBand, otherArtist }) {
  const event = id('55')
  const otherVenue = id('56')
  const submit = (target, note) => value('select membership_status from submit_event_application($1,$2,$3)', [event, target, note])
  const review = (host, membership, decision) => value('select review_event_application($1,$2,$3,$4)', [event, host, membership, decision])
  const confirmed = target => value("select count(*)::int from bookings where event_id=$1 and band_id=$2 and status='confirmed'", [event, target])
  const applicationMessages = target => rows(`select kind,body from private_chat_messages where sender_profile_id=$1
    and body like 'Application for Open bill%'`, [target])
  const messages = () => rows('select body from backstage_messages where event_id=$1', [event])
  const post = (user, target) => db.query(`insert into backstage_messages(event_id,sender_user_id,sender_kind,sender_band_id,body)
    values ($1,$2,'artist',$3,'Soundcheck?')`, [event, user, target])
  const noRoom = async (user, target) => as('authenticated', user, async () => {
    assert.deepEqual(await messages(), [])
    await assert.rejects(post(user, target), /row-level security/)
  })
  await db.query('insert into venues(id,claimed_by_user_id) values ($1,$2)', [otherVenue, venueOwner])
  await db.query(`insert into events(id,venue_id,title,slug,event_date,needed_artist_count,is_public,status)
    values ($1,$2,'Open bill','open-bill',current_date+60,1,true,'active')`, [event, venue])
  await db.query("insert into backstage_messages(event_id,body) values ($1,'Load in at six')", [event])
  await as('anon', null, async () => {
    await assert.rejects(submit(band, 'Our set'), /permission denied/)
    await assert.rejects(review(venue, event, 'accepted'), /permission denied/)
  })
  await as('authenticated', artist, async () => {
    await assert.rejects(submit(declinedBand, 'Wrong artist'), /profile you manage/)
    await assert.rejects(submit(band, '   '), /Add an application note/)
  })
  await db.query('update events set is_accepting_artists=false where id=$1', [event])
  await as('authenticated', artist, async () => {
    await assert.rejects(submit(band, 'Our set'), /not accepting applications/)
  })
  await db.query('update events set is_accepting_artists=true where id=$1', [event])

  // Existing incoming requests require a response in Chats. The failed
  // application leaves no membership. Once accepted the note is a message.
  let thread
  await as('authenticated', venueOwner, async () => {
    const request = await value("select request_private_chat('venue',$1,'band',$2,'Hello')", [venue, declinedBand])
    thread = request.thread_id
  })
  await as('authenticated', otherArtist, async () => {
    await assert.rejects(submit(declinedBand, 'Opening set'), /waiting in Chats/)
    assert.deepEqual(await rows('select id from event_artist_memberships where event_id=$1', [event]), [])
    await db.query("select respond_to_private_chat_request($1,'band',$2,'accept',null)", [thread, declinedBand])
    assert.equal(await submit(declinedBand, 'Opening set'), 'applied')
    assert.equal(await submit(declinedBand, 'Retry'), 'applied')
    assert.deepEqual(await applicationMessages(declinedBand), [{ kind: 'message', body: 'Application for Open bill\n\nOpening set' }])
  })
  await as('authenticated', artist, async () => {
    assert.equal(await submit(band, '  Thirty minutes  '), 'applied')
    assert.equal(await submit(band, 'Retry'), 'applied')
    assert.deepEqual(await applicationMessages(band), [{ kind: 'request', body: 'Application for Open bill\n\nThirty minutes' }])
  })

  const pending = await rows('select id,band_id,application_note,status from event_artist_memberships where event_id=$1 order by band_id', [event])
  assert.deepEqual(pending.map(row => [row.band_id, row.application_note, row.status]),
    [[band, 'Thirty minutes', 'applied'], [declinedBand, 'Opening set', 'applied']])
  const [accept, decline] = pending.map(row => row.id)
  await noRoom(artist, band)
  await noRoom(otherArtist, declinedBand)
  assert.equal(await confirmed(band), 0)
  assert.equal(await confirmed(declinedBand), 0)
  await db.query(`insert into venue_booking_dates(venue_id,show_date,bill_cap,is_closed_to_more_bands)
    select venue_id,event_date,2,true from events where id=$1`, [event])
  await as('authenticated', venueOwner, async () => {
    await assert.rejects(review(venue, accept, 'accepted'), /closed to more bands/)
    assert.equal(await value('select status from event_artist_memberships where id=$1', [accept]), 'applied')
    assert.equal((await messages()).length, 1, 'failed booking also rolls back the review')
  })
  await db.query('update venue_booking_dates set is_closed_to_more_bands=false where venue_id=$1 and show_date=current_date+60', [venue])
  await as('authenticated', artist, async () => {
    await assert.rejects(review(venue, accept, 'accepted'), /venue that hosts/)
  })
  await as('authenticated', venueOwner, async () => {
    await assert.rejects(review(otherVenue, accept, 'accepted'), /venue that hosts/)
    await assert.rejects(review(venue, accept, 'invited'), /application decision/)
    await assert.rejects(review(venue, id('10'), 'accepted'), /Application not found/)
    assert.deepEqual(await rows('select application_note from event_artist_memberships where event_id=$1 order by band_id', [event]),
      [{ application_note: 'Thirty minutes' }, { application_note: 'Opening set' }])
    for (const [membership, decision, conflict] of [[accept, 'accepted', 'declined'], [decline, 'declined', 'accepted']]) {
      assert.equal(await review(venue, membership, decision), 'open-bill')
      assert.equal(await review(venue, membership, decision), 'open-bill')
      await assert.rejects(review(venue, membership, conflict), /already been reviewed/)
    }
  })
  assert.equal(await confirmed(band), 1)
  assert.equal(await confirmed(declinedBand), 0)
  assert.equal((await messages()).length, 3, 'initial message plus one per review')
  await as('authenticated', artist, async () => {
    assert.equal(await submit(band, 'Late retry'), 'accepted')
    assert.equal((await applicationMessages(band)).length, 1)
    assert.equal((await messages()).length, 3)
    await post(artist, band)
  })
  await as('authenticated', otherArtist, async () => {
    assert.equal(await submit(declinedBand, 'Late retry'), 'declined')
    assert.equal((await applicationMessages(declinedBand)).length, 1)
  })
  await noRoom(otherArtist, declinedBand)
  await db.query('update events set lineup_published=true where id=$1', [event])
  await as('anon', null, async () => {
    const lineup = await rows('select band_id from get_public_event_lineup($1)', [event])
    assert.deepEqual(lineup, [{ band_id: band }])
  })
  console.log('Application notes, profile ownership, chat consent, retries, conflicting reviews, bookings and room access passed.')
}
