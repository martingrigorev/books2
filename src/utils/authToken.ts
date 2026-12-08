let currentAuthToken: string | null = null;

export function setClientAuthToken(token: string | null): void {
  currentAuthToken = token;
}

export function getClientAuthToken(): string | null {
  return currentAuthToken;
}
