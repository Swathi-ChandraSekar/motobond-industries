/**
 * Enquiry submission boundary.
 * PHASE 1: there is no backend, so nothing is sent. This resolves with `delivered: false`
 * so the UI can say so honestly. In the MERN phase, replace the body with an axios POST
 * to the enquiries endpoint and return `{ delivered: true }` on success.
 */
export async function submitEnquiry(values) {
  void values
  await new Promise((resolve) => setTimeout(resolve, 600))
  return { delivered: false }
}
