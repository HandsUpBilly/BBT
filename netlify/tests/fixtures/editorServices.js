// Test-process bindings for the two external services used by the handlers.
export const services = {};
export class AdminAuthError extends Error {}
export const authErrorResponse = () => Response.json({ errors: ['Sign in'] }, { status: 401 });
export async function requireAdminGoogleUser() {
  if (services.reject) throw new AdminAuthError();
  return services.admin;
}

export function getStore({ name }) {
  services.opened.push(name);
  if (name !== 'editor-drafts') {
    return { list: async () => ({ blobs: [] }), getWithMetadata: async () => null };
  }
  return {
    async getWithMetadata(key) {
      if (key !== services.key) throw new Error('Unexpected catalogue key');
      return { data: JSON.stringify(services.catalog), etag: String(services.writes) };
    },
    async set(key, data, { onlyIfMatch }) {
      if (key !== services.key || onlyIfMatch !== String(services.writes)) return { modified: false };
      services.writes++;
      services.catalog = JSON.parse(data);
      return { modified: true };
    },
  };
}
