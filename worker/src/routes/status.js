// TODO: Add a public service status endpoint.
export async function handleStatus() {
  return Response.json({ status: 'ok' });
}
