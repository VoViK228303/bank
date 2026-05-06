import React, { createContext, useContext, useEffect, useState } from 'react';
import { auth, db } from './firebase';
import { 
  onAuthStateChanged, 
  User, 
  signInWithPopup, 
  GoogleAuthProvider,
  signOut,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendEmailVerification,
  updateProfile
} from 'firebase/auth';
import { doc, getDoc, setDoc, writeBatch, serverTimestamp, onSnapshot } from 'firebase/firestore';

interface AuthContextType {
  user: User | null;
  loading: boolean;
  signIn: () => Promise<void>;
  logOut: () => Promise<void>;
  signInWithEmail: (email: string, pass: string) => Promise<void>;
  signUpWithEmail: (email: string, pass: string, username: string) => Promise<void>;
  balance: number;
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  loading: true,
  signIn: async () => {},
  logOut: async () => {},
  signInWithEmail: async () => {},
  signUpWithEmail: async () => {},
  balance: 0,
});

export const useAuth = () => useContext(AuthContext);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [balance, setBalance] = useState<number>(0);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (currUser) => {
      setUser(currUser);
      if (currUser && currUser.emailVerified) {
        // Ensure user profiles exist
        const publicRef = doc(db, 'publicProfiles', currUser.uid);
        const privateRef = doc(db, 'privateProfiles', currUser.uid);
        
        try {
          const publicSnap = await getDoc(publicRef);
          if (!publicSnap.exists()) {
            const batch = writeBatch(db);
            batch.set(publicRef, {
              username: currUser.displayName || currUser.email?.split('@')[0] || 'Player',
              balance: 25000,
              updatedAt: serverTimestamp(),
            });
            batch.set(privateRef, {
              email: currUser.email || '',
              createdAt: serverTimestamp(),
            });
            await batch.commit();
          }
        } catch (error) {
          console.error("Error setting up user:", error);
        }
      }
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  // Listen to balance changes
  useEffect(() => {
    if (!user || !user.emailVerified) {
      setBalance(0);
      return;
    }
    
    const unsubscribe = onSnapshot(doc(db, 'publicProfiles', user.uid), (docS) => {
      if (docS.exists()) {
        setBalance(docS.data().balance || 0);
      }
    });
    
    return () => unsubscribe();
  }, [user]);

  const signIn = async () => {
    const provider = new GoogleAuthProvider();
    try {
      await signInWithPopup(auth, provider);
    } catch (e) {
      console.error(e);
      throw e;
    }
  };

  const signInWithEmail = async (email: string, pass: string) => {
    await signInWithEmailAndPassword(auth, email, pass);
    if (!auth.currentUser?.emailVerified) {
      throw new Error("Пожалуйста, подтвердите вашу почту перед входом (проверьте входящие).");
    }
  };

  const signUpWithEmail = async (email: string, pass: string, username: string) => {
    const uc = await createUserWithEmailAndPassword(auth, email, pass);
    await updateProfile(uc.user, { displayName: username });
    await sendEmailVerification(uc.user);
    await signOut(auth); // Require sign-in after verification
  };

  const logOut = async () => {
    await signOut(auth);
  };

  return (
    <AuthContext.Provider value={{ user, loading, signIn, logOut, signInWithEmail, signUpWithEmail, balance }}>
      {children}
    </AuthContext.Provider>
  );
}
