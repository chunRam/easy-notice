import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import {
	collection, deleteDoc, doc, getDocs, getFirestore, orderBy, query, runTransaction,
	serverTimestamp, Timestamp
} from 'firebase/firestore/lite';
import type { Explanation, Mode } from './types.ts';

const app = initializeApp({
	apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
	authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
	projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
	appId: import.meta.env.VITE_FIREBASE_APP_ID
});

const auth = getAuth(app);
const database = getFirestore(app);

export function watchAccount(callback: (user: User | null) => void) {
	return onAuthStateChanged(auth, callback);
}

export async function signIn() {
	return (await signInWithPopup(auth, new GoogleAuthProvider())).user;
}

export function logOut() {
	return signOut(auth);
}

function notices(uid: string) {
	return collection(database, 'users', uid, 'notices');
}

export async function saveNotice(uid: string, id: string, result: Explanation, mode: Mode) {
	const ref = doc(notices(uid), id);
	await runTransaction(database, async (transaction) => {
		if ((await transaction.get(ref)).exists()) return;
		transaction.set(ref, {
			title: result.title, summary: result.summary, mode, createdAt: serverTimestamp()
		});
	});
}

export interface SavedNotice {
	id: string;
	title: string;
	summary: string;
	mode: Mode;
	createdAt: Date;
}

export async function listNotices(uid: string): Promise<SavedNotice[]> {
	const snapshot = await getDocs(query(notices(uid), orderBy('createdAt', 'desc')));
	return snapshot.docs.map((entry) => {
		const data = entry.data();
		return {
			id: entry.id, title: data.title, summary: data.summary, mode: data.mode,
			createdAt: (data.createdAt as Timestamp).toDate()
		};
	});
}

export function removeNotice(uid: string, id: string) {
	return deleteDoc(doc(notices(uid), id));
}
