export const dynamic = 'force-dynamic'

export function GET() {
  const prefix = process.env.IOS_APP_ID_PREFIX
  const bundle = process.env.IOS_BUNDLE_IDENTIFIER
  if (!prefix || !/^[A-Z0-9]{10}$/.test(prefix) || !bundle || !/^(?:[a-zA-Z0-9-]+\.)+[a-zA-Z0-9-]+$/.test(bundle))
    return new Response(null, { status: 404, headers: { 'Cache-Control': 'no-store' } })

  // Associate the canonical shared pages. Keep Studio, invitation and other deep actions on the web.
  const components = [
    { '?': '?*', exclude: true },
    { '#': '?*', exclude: true },
    ...['bands', 'venues', 'events'].flatMap(section => [
      { '/': '/' + section + '/*/*', exclude: true },
      { '/': '/' + section + '/?*' },
    ]),
  ]
  return Response.json({ applinks: { details: [{ appIDs: [prefix + '.' + bundle], components }] } })
}
