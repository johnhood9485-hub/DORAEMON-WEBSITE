// TODO: Add the Cloudflare Worker entry point and route requests.
export default {
  async fetch() {
    return new Response('Doraemon API scaffold', { status: 200 });
  },
};
