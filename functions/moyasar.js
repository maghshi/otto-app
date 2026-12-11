// Moyasar: look a payment up with the SECRET key. The secret key lives only in Secret Manager
// (firebase functions:secrets:set MOYASAR_SECRET_KEY) — never in the app or the repo.
// Docs: GET https://api.moyasar.com/v1/payments/{id}, HTTP Basic auth, secret key as the username.
export async function fetchPayment(id, secretKey) {
  if (!secretKey) throw new Error('MOYASAR_SECRET_KEY is not set');
  const res = await fetch('https://api.moyasar.com/v1/payments/' + encodeURIComponent(id), {
    headers: { Authorization: 'Basic ' + Buffer.from(secretKey + ':').toString('base64') },
  });
  if (!res.ok) throw new Error('Moyasar lookup failed: HTTP ' + res.status);
  /** @type {{id:string,status:string,amount:number,currency:string,source?:{message?:string}}} */
  const body = await res.json();
  return body;
}
