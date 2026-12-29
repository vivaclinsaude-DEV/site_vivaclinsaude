import { logoutPatientPortal } from "../../../patient-portal-server";

export async function POST(request: Request) {
  const response = Response.json({ loggedOut: true });
  response.headers.append("Set-Cookie", await logoutPatientPortal(request));
  return response;
}
