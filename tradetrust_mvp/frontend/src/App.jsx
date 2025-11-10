import { useState, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Link, useNavigate, useParams } from 'react-router-dom';
import axios from 'axios';

const API = import.meta.env.VITE_API_URL || 'http://localhost:4000';

function useAuth() {
  const token = localStorage.getItem('token');
  const isLoggedIn = !!token;
  return { token, isLoggedIn };
}

function Login() {
  const [email,setEmail]=useState('');
  const [password,setPassword]=useState('');
  const nav = useNavigate();
  async function login(e){
    e.preventDefault();
    try{
      const res = await axios.post(`${API}/login`, { email, password });
      localStorage.setItem('token', res.data.token);
      nav('/dashboard');
    }catch(err){ alert(err.response?.data?.error || 'Login failed') }
  }
  return (
    <div className='flex items-center justify-center h-screen'>
      <form onSubmit={login} className='bg-white shadow-lg p-6 rounded-2xl w-80'>
        <h2 className='text-xl mb-4 font-bold text-center'>Tradesperson Login</h2>
        <input className='border p-2 w-full mb-3' placeholder='Email' value={email} onChange={e=>setEmail(e.target.value)} />
        <input className='border p-2 w-full mb-3' type='password' placeholder='Password' value={password} onChange={e=>setPassword(e.target.value)} />
        <button className='bg-blue-500 text-white w-full py-2 rounded-lg'>Login</button>
        <p className='text-sm text-center mt-3'>No account? <Link to='/signup' className='text-blue-600'>Sign up</Link></p>
      </form>
    </div>
  );
}

function Signup(){
  const [name,setName]=useState('');
  const [email,setEmail]=useState('');
  const [password,setPassword]=useState('');
  const nav = useNavigate();
  async function signup(e){
    e.preventDefault();
    try{
      await axios.post(`${API}/signup`, { name, email, password });
      alert('Account created. Please wait for verification.');
      nav('/login');
    }catch(err){ alert(err.response?.data?.error || 'Signup failed') }
  }
  return (
    <div className='flex items-center justify-center h-screen'>
      <form onSubmit={signup} className='bg-white shadow-lg p-6 rounded-2xl w-80'>
        <h2 className='text-xl mb-4 font-bold text-center'>Tradesperson Signup</h2>
        <input className='border p-2 w-full mb-3' placeholder='Name' value={name} onChange={e=>setName(e.target.value)} />
        <input className='border p-2 w-full mb-3' placeholder='Email' value={email} onChange={e=>setEmail(e.target.value)} />
        <input className='border p-2 w-full mb-3' type='password' placeholder='Password' value={password} onChange={e=>setPassword(e.target.value)} />
        <button className='bg-green-500 text-white w-full py-2 rounded-lg'>Sign Up</button>
      </form>
    </div>
  );
}

function Dashboard(){
  const { token, isLoggedIn } = useAuth();
  const [query,setQuery]=useState('');
  const [clients,setClients]=useState([]);
  const nav = useNavigate();
  useEffect(()=>{ if(!isLoggedIn) nav('/login') }, [isLoggedIn]);
  async function searchClients(){
    const res = await axios.get(`${API}/clients?q=${query}`);
    setClients(res.data || []);
  }
  return (
    <div className='p-6'>
      <header className='flex justify-between items-center mb-4'>
        <h1 className='text-2xl font-bold'>TradeTrust Dashboard</h1>
        <div>
          <Link to='/admin' className='mr-4 text-sm text-gray-700 underline'>Admin</Link>
          <button onClick={()=>{ localStorage.removeItem('token'); nav('/login'); }} className='bg-red-500 text-white px-3 py-1 rounded-lg'>Logout</button>
        </div>
      </header>

      <div className='mb-6'>
        <input className='border p-2 rounded-lg mr-2' placeholder='Search clients...' value={query} onChange={e=>setQuery(e.target.value)} />
        <button onClick={searchClients} className='bg-blue-500 text-white px-4 py-2 rounded-lg'>Search</button>
      </div>

      <ul className='grid gap-3'>
        {clients.map(c=>(
          <li key={c.id} className='border p-3 rounded-xl shadow-sm hover:bg-gray-50 cursor-pointer' onClick={()=>nav(`/clients/${c.id}`)}>
            <h3 className='font-semibold'>{c.name}</h3>
            <p>⭐ {c.avgRating ? Number(c.avgRating).toFixed(1) : 'No reviews yet'}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}

function ClientProfile(){
  const { id } = useParams();
  const { token } = useAuth();
  const [client,setClient]=useState(null);
  const [reviews,setReviews]=useState([]);
  const [rating,setRating]=useState(5);
  const [comment,setComment]=useState('');

  async function loadData(){
    const res = await axios.get(`${API}/clients/${id}`);
    setClient(res.data.client);
    setReviews(res.data.reviews);
  }

  useEffect(()=>{ loadData(); }, [id]);

  async function addReview(e){
    e.preventDefault();
    try{
      await axios.post(`${API}/reviews`, { clientName: client.name, rating, comment }, { headers: { Authorization: `Bearer ${token}` }});
      setComment(''); setRating(5);
      loadData();
    }catch(err){ alert(err.response?.data?.error || 'Failed') }
  }

  if(!client) return <div className='p-6'>Loading...</div>;

  return (
    <div className='p-6'>
      <Link to='/dashboard' className='text-blue-600 underline'>← Back</Link>
      <h2 className='text-2xl font-bold mt-2'>{client.name}</h2>
      <p className='text-gray-600 mb-4'>{client.description || 'No description'}</p>

      <form onSubmit={addReview} className='mb-6 border p-4 rounded-xl bg-gray-50'>
        <h3 className='font-semibold mb-2'>Leave a Review</h3>
        <select value={rating} onChange={e=>setRating(e.target.value)} className='border p-2 rounded mb-2'>
          {[1,2,3,4,5].map(r=> <option key={r} value={r}>{r} Star{r>1 && 's'}</option>)}
        </select>
        <textarea className='border p-2 w-full rounded mb-2' placeholder='Your comment...' value={comment} onChange={e=>setComment(e.target.value)} />
        <button className='bg-green-600 text-white px-4 py-2 rounded-lg'>Submit Review</button>
      </form>

      <h3 className='text-xl font-semibold mb-2'>Reviews</h3>
      {reviews.length===0 && <p>No reviews yet.</p>}
      <ul className='space-y-3'>
        {reviews.map(r=>(
          <li key={r.id} className='border p-3 rounded-lg'>
            <p><strong>{r.tradesperson_name}</strong> — ⭐ {r.rating}</p>
            <p>{r.comment}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}

function AdminDashboard(){
  const [tradespeople,setTradespeople]=useState([]);
  const [loading,setLoading]=useState(true);
  const API = import.meta.env.VITE_API_URL || 'http://localhost:4000';
  const ADMIN_KEY = import.meta.env.VITE_ADMIN_KEY || '';

  useEffect(()=>{
    fetch(`${API}/admin/tradespeople`, { headers: { 'x-admin-key': ADMIN_KEY } })
      .then(r=>r.json()).then(data=>{ setTradespeople(data); setLoading(false); })
      .catch(()=>{ setLoading(false); });
  },[]);

  const verifyUser = async (id) => {
    await fetch(`${API}/admin/verify/${id}`, { method: 'POST', headers: { 'x-admin-key': ADMIN_KEY } });
    setTradespeople(prev => prev.map(t => t.id===id ? { ...t, verified: 1 } : t));
  };

  const deleteUser = async (id) => {
    await fetch(`${API}/admin/delete/${id}`, { method: 'DELETE', headers: { 'x-admin-key': ADMIN_KEY } });
    setTradespeople(prev => prev.filter(t => t.id !== id));
  };

  if(loading) return <p className='p-4'>Loading...</p>;

  return (
    <div className='max-w-3xl mx-auto mt-8 p-4'>
      <h1 className='text-2xl font-bold mb-6'>Admin Dashboard</h1>
      <table className='w-full border-collapse border'>
        <thead><tr className='bg-gray-100'><th className='p-2 border'>Name</th><th className='p-2 border'>Email</th><th className='p-2 border'>Verified</th><th className='p-2 border'>Actions</th></tr></thead>
        <tbody>
          {tradespeople.map(t=>(
            <tr key={t.id} className='text-center border'>
              <td className='p-2 border'>{t.name}</td>
              <td className='p-2 border'>{t.email}</td>
              <td className='p-2 border'>{t.verified ? '✅' : '❌'}</td>
              <td className='p-2 border space-x-2'>
                {!t.verified && <button onClick={()=>verifyUser(t.id)} className='bg-green-500 text-white px-2 py-1 rounded'>Verify</button>}
                <button onClick={()=>deleteUser(t.id)} className='bg-red-500 text-white px-2 py-1 rounded'>Delete</button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function App(){
  return (
    <Router>
      <Routes>
        <Route path='/' element={<Login/>} />
        <Route path='/login' element={<Login/>} />
        <Route path='/signup' element={<Signup/>} />
        <Route path='/dashboard' element={<Dashboard/>} />
        <Route path='/clients/:id' element={<ClientProfile/>} />
        <Route path='/admin' element={<AdminDashboard/>} />
      </Routes>
    </Router>
  );
}
