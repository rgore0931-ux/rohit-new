const DEFAULT_API_BASE=import.meta.env.DEV
  ? 'http://127.0.0.1:5000'
  : 'https://rohit-new-1.onrender.com';
const BASE=(import.meta.env.VITE_API_BASE_URL||DEFAULT_API_BASE).replace(/\/$/,'');
async function request(path,options={}){const res=await fetch(BASE+path,{...options,headers:{...(options.body?{'Content-Type':'application/json'}:{}),...options.headers}});const raw=await res.text();let data;try{data=raw?JSON.parse(raw):null}catch{data=raw}if(!res.ok)throw new Error((data&&typeof data==='object'&&(data.error||data.message))||('HTTP '+res.status+' at '+path));return data}
export const api={base:BASE,events:()=>request('/api/events'),users:()=>request('/api/users'),registrations:()=>request('/api/registrations'),mine:id=>request('/api/me/registrations?user_id='+encodeURIComponent(id)),event:id=>request('/api/events/'+encodeURIComponent(id)),attendees:id=>request('/api/events/'+encodeURIComponent(id)+'/registrations'),register:body=>request('/api/registrations',{method:'POST',body:JSON.stringify(body)}),createEvent:body=>request('/api/events',{method:'POST',body:JSON.stringify(body)})};
export function rows(data){if(Array.isArray(data))return data;if(data&&typeof data==='object'){for(const key of ['events','users','registrations','data','results','items'])if(Array.isArray(data[key]))return data[key]}return []}
