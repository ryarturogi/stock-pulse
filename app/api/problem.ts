/** An error in the format of RFC 9457. */
export function problem(
  status: number,
  title: string,
  headers: Record<string, string> = {},
): Response {
  return Response.json(
    { status, title },
    {
      status,
      headers: {
        'Content-Type': 'application/problem+json',
        'Cache-Control': 'no-store',
        ...headers,
      },
    },
  )
}
