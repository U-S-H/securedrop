import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getDatabase } from 'firebase/database';

const firebaseConfig = {
  apiKey: "AIzaSyAfFNeNiZD-pV4-Xwrom6z5-yQ6b5Bk5kQ",
  authDomain: "talkzone-3dd4a.firebaseapp.com",
  databaseURL: "https://talkzone-3dd4a-default-rtdb.firebaseio.com",
  projectId: "talkzone-3dd4a",
  messagingSenderId: "690220216857",
  appId: "1:690220216857:web:8371be61ea544b69bc7088"
};

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const database = getDatabase(app);
export const storage = getStorage(app);