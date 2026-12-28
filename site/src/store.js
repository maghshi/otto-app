// The website's pages were written against a small database interface (window.claude.use('db')):
// doc(path) / collection(path) with onSnapshot, set, update, add, delete and get. This file gives the
// hosted site the same interface on top of Firestore, so the pages run unchanged.
// Every website collection is stored with a "site_" prefix so it never collides with the app's own data.
import { getFirestore, doc, collection, onSnapshot, setDoc, updateDoc, addDoc, deleteDoc, getDoc, getDocs, query, orderBy, limit } from 'firebase/firestore';

const path = (p) => 'site_' + String(p).replace(/^\/+/, '');
const docSnap = (s) => ({ id: s.id, exists: s.exists(), data: () => s.data(), metadata: s.metadata });
const listSnap = (s) => ({ docs: s.docs.map(docSnap), empty: s.empty, size: s.size, metadata: s.metadata });

export function makeDb(app) {
  const fs = getFirestore(app);
  const wrapDoc = (ref) => ({
    id: ref.id,
    set: (data) => setDoc(ref, data),
    update: (data) => updateDoc(ref, data),
    delete: () => deleteDoc(ref),
    get: async () => docSnap(await getDoc(ref)),
    onSnapshot: (next, error) => onSnapshot(ref, (s) => next(docSnap(s)), error || (() => {})),
  });
  const wrapQuery = (q) => ({
    orderBy: (field, dir) => wrapQuery(query(q, orderBy(field, dir === 'desc' ? 'desc' : 'asc'))),
    limit: (n) => wrapQuery(query(q, limit(n))),
    get: async () => listSnap(await getDocs(q)),
    onSnapshot: (next, error) => onSnapshot(q, (s) => next(listSnap(s)), error || (() => {})),
  });
  return {
    doc: (p) => wrapDoc(doc(fs, path(p))),
    collection: (p) => {
      const ref = collection(fs, path(p));
      return Object.assign(wrapQuery(ref), {
        doc: (id) => wrapDoc(id ? doc(ref, id) : doc(ref)),
        add: async (data) => wrapDoc(await addDoc(ref, data)),
      });
    },
  };
}
