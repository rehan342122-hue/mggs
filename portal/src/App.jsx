import React, { useState, useEffect } from 'react';
import { initializeApp } from 'firebase/app';
import { 
  getAuth, signInWithEmailAndPassword, signOut, sendPasswordResetEmail, onAuthStateChanged
} from 'firebase/auth';
import { 
  getFirestore, collection, addDoc, deleteDoc, doc as docRef, onSnapshot, query as fbQuery, where 
} from 'firebase/firestore';

// ==========================================
// 1. FIREBASE CONFIGURATION (Feature 1 & 2)
// ==========================================
const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

// ==========================================
// 2. MAIN APP COMPONENT
// ==========================================
export default function App() {
  const [user, setUser] = useState(null);

  // Monitor Auth State
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
    });
    return () => unsubscribe();
  }, []);

  return (
    <div style={{ fontFamily: 'Arial, sans-serif', margin: 0, padding: 0 }}>
      {!user ? <LoginScreen /> : <AdminDashboard user={user} />}
    </div>
  );
}

// ==========================================
// 3. LOGIN SCREEN (Features 1, 15, 16)
// ==========================================
const LoginScreen = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  const handleLogin = async (e) => {
    e.preventDefault();
    try {
      await signInWithEmailAndPassword(auth, email, password);
    } catch (err) {
      setError("Login Failed: " + err.message);
    }
  };

  const handleResetPassword = async () => {
    if(!email) return alert("Please enter email first!");
    try {
      await sendPasswordResetEmail(auth, email);
      alert("Password reset link sent to your email!");
    } catch (err) {
      setError("Reset Failed: " + err.message);
    }
  };

  return (
    <div style={{ maxWidth: '400px', margin: '100px auto', padding: '20px', border: '1px solid #ccc', borderRadius: '8px' }}>
      <h2 style={{ textAlign: 'center' }}>MGGS Portal Login</h2>
      {error && <p style={{ color: 'red', fontSize: '14px' }}>{error}</p>}
      
      <form onSubmit={handleLogin} style={{ display: 'flex', flexDirection: 'column', gap: '15px' }}>
        <input 
          type="email" placeholder="Email (e.g. admin@mggs.edu)" 
          value={email} onChange={(e) => setEmail(e.target.value)} 
          style={{ padding: '10px' }} required 
        />
        <input 
          type="password" placeholder="Password" 
          value={password} onChange={(e) => setPassword(e.target.value)} 
          style={{ padding: '10px' }} required 
        />
        <button type="submit" style={{ padding: '10px', background: '#007BFF', color: '#fff', border: 'none', cursor: 'pointer' }}>
          Login
        </button>
      </form>
      
      <p onClick={handleResetPassword} style={{ color: '#007BFF', cursor: 'pointer', textAlign: 'center', marginTop: '15px' }}>
        Forgot Password?
      </p>
    </div>
  );
};

// ==========================================
// 4. ADMIN DASHBOARD & CRUD (Features 3, 4, 21, 22, 23, 30)
// ==========================================
const AdminDashboard = ({ user }) => {
  const [students, setStudents] = useState([]);
  const [stats, setStats] = useState({ total: 0 });
  
  // Form States
  const [name, setName] = useState('');
  const [studentClass, setStudentClass] = useState('');
  const [searchQuery, setSearchQuery] = useState('');

  // Feature 22 & 23: Live Database Listeners & Search
  useEffect(() => {
    const studentRef = collection(db, 'students');
    
    // If search is active, filter live data, else show all
    const q = searchQuery 
      ? fbQuery(studentRef, where('name', '>=', searchQuery), where('name', '<=', searchQuery + '\\uf8ff'))
      : studentRef;

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const studentData = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
      setStudents(studentData);
      
      // Update Live Stats
      if(!searchQuery) setStats({ total: snapshot.size });
    });

    return () => unsubscribe();
  }, [searchQuery]);

  // Feature 30: CREATE Operation
  const addStudent = async (e) => {
    e.preventDefault();
    try {
      await addDoc(collection(db, 'students'), { name, class: studentClass, addedAt: new Date() });
      setName(''); setStudentClass('');
    } catch (err) {
      console.error("Error adding student: ", err);
    }
  };

  // Feature 30: DELETE Operation
  const deleteStudent = async (id) => {
    if(window.confirm("Are you sure?")) {
      await deleteDoc(docRef(db, 'students', id));
    }
  };

  return (
    <div style={{ padding: '20px' }}>
      {/* HEADER */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#333', color: 'white', padding: '10px 20px', borderRadius: '8px' }}>
        <h2>Admin Panel - MGGS</h2>
        <div>
          <span style={{ marginRight: '15px' }}>{user.email}</span>
          <button onClick={() => signOut(auth)} style={{ padding: '8px 15px', background: 'red', color: 'white', border: 'none', cursor: 'pointer' }}>
            Logout
          </button>
        </div>
      </div>

      {/* LIVE STATS (Feature 21, 22) */}
      <div style={{ margin: '20px 0', padding: '20px', background: '#e3f2fd', borderRadius: '8px' }}>
        <h3>Live Analytics</h3>
        <p>Total Registered Students: <strong>{stats.total}</strong></p>
      </div>

      <div style={{ display: 'flex', gap: '20px' }}>
        {/* ADD STUDENT FORM */}
        <div style={{ flex: 1, padding: '20px', border: '1px solid #ccc', borderRadius: '8px' }}>
          <h3>Add New Student</h3>
          <form onSubmit={addStudent} style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <input type="text" placeholder="Student Name" value={name} onChange={(e)=>setName(e.target.value)} required style={{ padding: '8px' }}/>
            <input type="text" placeholder="Class (e.g. 10th A)" value={studentClass} onChange={(e)=>setStudentClass(e.target.value)} required style={{ padding: '8px' }}/>
            <button type="submit" style={{ padding: '10px', background: 'green', color: 'white', border: 'none' }}>Save Student</button>
          </form>
        </div>

        {/* STUDENT LIST & SEARCH */}
        <div style={{ flex: 2, padding: '20px', border: '1px solid #ccc', borderRadius: '8px' }}>
          <h3>Student Database</h3>
          <input 
            type="text" placeholder="Search by Name..." 
            value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)}
            style={{ padding: '8px', width: '100%', marginBottom: '15px' }}
          />
          
          <table style={{ width: '100%', textAlign: 'left', borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ borderBottom: '2px solid #ccc' }}>
                <th style={{ padding: '8px' }}>Name</th>
                <th style={{ padding: '8px' }}>Class</th>
                <th style={{ padding: '8px' }}>Action</th>
              </tr>
            </thead>
            <tbody>
              {students.map(student => (
                <tr key={student.id} style={{ borderBottom: '1px solid #eee' }}>
                  <td style={{ padding: '8px' }}>{student.name}</td>
                  <td style={{ padding: '8px' }}>{student.class}</td>
                  <td style={{ padding: '8px' }}>
                    <button onClick={() => deleteStudent(student.id)} style={{ padding: '5px 10px', background: 'red', color: 'white', border: 'none', borderRadius: '4px' }}>
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {students.length === 0 && <p style={{ textAlign: 'center', marginTop: '10px' }}>No students found.</p>}
        </div>
      </div>
    </div>
  );
};
