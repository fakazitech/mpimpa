// www.spottaz.com goes to spottaz.com (one address, one set of saved data in the browser).
export async function onRequest(ctx) {
  const u = new URL(ctx.request.url);
  if (u.hostname === 'www.spottaz.com') { u.hostname = 'spottaz.com'; return Response.redirect(u.toString(), 301); }
  return ctx.next();
}
