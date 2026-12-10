import assert from 'node:assert/strict'

export async function checkCalendarAndLogistics({ db, rows, value, as, id, venue, venueOwner, band, artist, declinedBand, otherArtist }) {
  const event = id('55') // Existing accepted and declined applicants from the application suite.
  const otherVenue = id('56')
  const read = (kind, profile, show = event) =>
    value('select read_show_logistics($1,$2,$3)', [show, kind, profile])
  const save = (host, fields) => value('select save_show_logistics($1,$2,$3)', [event, host, JSON.stringify(fields)])
  const notices = () => rows("select body from backstage_messages where event_id=$1 and body='Venue updated the pinned logistics.'", [event])
  await db.query('update bands set user_id=$1 where id in ($2,$3)', [venueOwner, band, declinedBand])
  await as('authenticated', venueOwner, async () => {
    assert.deepEqual(await read('venue', venue), {})
    assert.equal(await save(venue, { load_in: '  Side door ', soundcheck: '5 PM' }), 'open-bill')
    await save(venue, { parking_access: 'North lot' })
    await save(venue, { parking_access: 'North lot' })
    assert.equal((await notices()).length, 2)
    const host = await read('venue', venue)
    assert.equal(host.load_in, 'Side door')
    assert.equal(host.soundcheck, '5 PM')
    assert.equal(host.parking_access, 'North lot')
    assert.deepEqual(await read('band', band), host)
    assert.equal(await read('band', declinedBand), null)
    assert.equal(await read('venue', otherVenue), null)
    await assert.rejects(save(otherVenue, { notes: 'Wrong venue' }), /Only the host/)
    await assert.rejects(save(band, { notes: 'Wrong profile' }), /Only the host/)
    await assert.rejects(save(venue, { unknown: 'Not a field' }), /Check the logistics fields/)
    await save(venue, { soundcheck: '' })
    assert.equal((await read('band', band)).soundcheck, null)
    assert.equal((await read('band', band)).load_in, 'Side door')
  })
  await as('anon', null, async () => {
    await assert.rejects(read('band', band), /permission denied/)
    await assert.rejects(db.query('select * from event_logistics'), /permission denied/)
  })

  const membership = await value('select id from event_artist_memberships where event_id=$1 and band_id=$2', [event, declinedBand])
  for (const [status, allowed] of [['invited', true], ['applied', false], ['removed', false], ['removal_requested', true]]) {
    await db.query('update event_artist_memberships set status=$2 where id=$1', [membership, status])
    await as('authenticated', venueOwner, async () => {
      assert.equal((await read('band', declinedBand))?.load_in ?? null, allowed ? 'Side door' : null, status)
    })
  }
  await db.query("update event_artist_memberships set status='declined' where id=$1", [membership])
  await db.query('update bands set user_id=$2 where id=$1', [band, artist])
  await db.query('update bands set user_id=$2 where id=$1', [declinedBand, otherArtist])
  await as('authenticated', artist, async () => {
    assert.equal((await read('band', band)).load_in, 'Side door')
    assert.equal(await read('venue', venue), null)
    await assert.rejects(save(venue, { notes: 'Artist edit' }), /Only the host/)
  })

  const date = '2031-12-17'
  const block = (day) => db.query('insert into venue_unavailable_dates(venue_id,unavailable_date,created_by_user_id) values ($1,$2,$3)', [venue, day, venueOwner])
  const create = () => db.query("insert into events(venue_id,event_date,title,slug) values ($1,$2,'Calendar test','calendar-test')", [venue,date])
  await as('authenticated', venueOwner, async () => {
    await block(date)
    await assert.rejects(block(await value('select event_date::text from events where id=$1', [event])), /already has a show/)
  })
  await assert.rejects(create(), /date is marked unavailable/)
  await assert.rejects(db.query('update events set event_date=$2 where id=$1', [event,date]), /date is marked unavailable/)
  await as('authenticated', venueOwner, async () => {
    await db.query('delete from venue_unavailable_dates where venue_id=$1 and unavailable_date=$2', [venue,date])
  })
  await create()
  await assert.rejects(block(date), /already has a show/)
  console.log('Calendar block, reopen and conflicts, selected-profile logistics, invitation review, anonymous access, field merging and retry checks passed.')
}
