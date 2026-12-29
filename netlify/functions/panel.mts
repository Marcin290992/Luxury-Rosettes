// /api/panel/...: the kittens of the breeder's panel. The work is in ../lib/panel.ts; here it is joined to Sanity.
import { createClient } from '@sanity/client';
import { panel, type Doc, type Store } from '../lib/panel';

const DOC = 'kittensPage';
const { SANITY_PROJECT_ID: projectId, SANITY_DATASET: dataset = 'production', SANITY_WRITE_TOKEN: token, PANEL_PASSWORD_HASH: hash } = process.env;

const connect = (id: string): Store => {
  const sanity = createClient({ projectId: id, dataset, token, apiVersion: '2025-01-01', useCdn: false });
  return {
    base: `https://cdn.sanity.io/images/${id}/${dataset}`,
    read: () => sanity.getDocument<Doc>(DOC) as Promise<Doc | undefined>,
    async write(rev, kittens) {
      // (no document yet: `create` fails if somebody has made it in the meantime)
      if (rev === null) return (await sanity.create({ _id: DOC, _type: DOC, kittens }))._rev;
      return (await sanity.patch(DOC).ifRevisionId(rev).set({ kittens }).commit())._rev;
    },
    upload: async (photo) => (await sanity.assets.upload('image', photo, { filename: 'kitten.jpg', contentType: 'image/jpeg' }))._id,
  };
};

export default (req: Request) => panel(req, hash, projectId && token ? connect(projectId) : null);
export const config = { path: '/api/panel/*' };
