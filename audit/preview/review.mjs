// Isolated, loopback-only preview. No production auth, live catalog, external fonts or API requests.
// Always run from the project root. Output stays outside the deployment bundle.
import { stripTypeScriptTypes } from 'node:module'
import { browserCheck } from './codec.mjs'
import {build} from 'vite'
import {fileURLToPath} from 'node:url'
import {resolve} from 'node:path'
import {readFileSync,existsSync} from 'node:fs'
import {createServer} from 'node:http'

const here=fileURLToPath(new URL('.',import.meta.url))
const out=resolve(here,'../../.clinical-ui.local/release-review/site')
const mockAuth=`
const role=new URLSearchParams(location.search).get('fixture')
const user=role==='admin'||role==='customer'?{uid:'qa-local-user',displayName:'QA Local',role,disabled:false}:null
const unavailable=async()=>{throw Error('Offline preview')}
export const AuthProvider=({children})=>children
export const useAuth=()=>({user,userProfile:user,customerProfile:null,pharmacistProfile:null,loading:false,login:unavailable,
  register:unavailable,resetPassword:unavailable,logout:unavailable,updateProfile:unavailable,refreshProfile:unavailable})`
const mockOrders=`
const mode=new URLSearchParams(location.search).get('outcome')
let rows=['pending','cancelled'].map((status,i)=>({
  status,userId:'local-only',id:i?'QA000002':'QA000001',items:[],total:0,subtotal:0,
  customerInfo:{fullName:'QA ONLY '+(i+1),city:'Test',phone:'00000000',address:'Test',notes:''}
}))
export const getAllOrders=async status=>rows.filter(o=>!status||o.status===status)
export const deleteOrder=async order=>{
  if(mode==='fail')throw Error('Offline preview')
  if(mode==='changed'){rows=rows.map(o=>o.id===order.id?{...o,status:'confirmed'}:o);return 'changed'}
  rows=rows.filter(o=>o.id!==order.id)
  return mode==='missing'?'missing':'deleted'
}
export const updateOrderStatus=async (id,status)=>{ rows=rows.map(o=>o.id===id?{...o,status}:o) }
export const createOrder=async()=>{throw Error('Offline preview')}
export const getUserOrders=async()=>[]
export const getOrder=async()=>null
`
const mockCatalog=`
const request=async()=>{if(new URLSearchParams(location.search).has('offline'))throw Error('Offline preview');return []}
export const homeProducts=request,catalogIndex=request,relatedProducts=request,freshCatalogIndex=request
export const storePage=async()=>({products:await request(),total:0})
export const catalogPriceRange=async()=>null
`
if(!process.argv.includes('--serve')){
  await build({envDir:false,publicDir:false,logLevel:'error',plugins:[{
    name:'qa-data-only',enforce:'pre',
    transformIndexHtml:{order:'pre',handler:html=>html.replace(/<link[^>]+https:\/\/fonts[^>]+>/g,'').replace(/<meta[^>]+https:\/\/neveraa[^>]+>/g,'')},
    transform(code,id){
      const path=id.replaceAll('\\','/')
      if(path.endsWith('/contexts/AuthContext.tsx'))return mockAuth
      if(path.endsWith('/services/firebase.ts'))return "export const app={options:{projectId:'demo-offline'}},auth={currentUser:null},db={app},realtimeDb=null; export default app"
      if(path.endsWith('/services/orders.ts'))return code.slice(code.indexOf('export const nextStatuses'),code.indexOf('};',code.indexOf('export const nextStatuses'))+2)+mockOrders
      if(path.endsWith('/services/catalog.ts'))return mockCatalog
      if(path.endsWith('/services/products.ts'))return code.replace(/export function readStoreProduct\([\s\S]*?\n\}/,"export function readStoreProduct(){return Promise.resolve(null)}")
    }
  }],build:{outDir:out,emptyOutDir:true,copyPublicDir:false}})
  console.info('QA-only local bundle built.')
  process.exit(0)
}
const server=createServer((req,res)=>{
  res.setHeader('Content-Security-Policy',"default-src 'self'; object-src 'none'; frame-ancestors 'self'; form-action 'none'; connect-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; script-src 'self'")
  res.setHeader('Permissions-Policy','microphone=(),camera=(),geolocation=()')
  res.setHeader('Cache-Control','no-store')
  if(req.headers.host!=='127.0.0.1:'+server.address().port||req.method!=='GET'){res.writeHead(403).end();return}
  const p=new URL(req.url,'http://127.0.0.1').pathname
  if(p==='/codec'){
    res.setHeader('Content-Type','text/html; charset=utf-8')
    res.end('<!doctype html><title>Local file checks</title><output>Running</output><script type="module" src="/codec-test.js"></script>')
    return
  }
  if(p==='/codec.js'||p==='/codec-test.js'){
    res.setHeader('Content-Type','text/javascript')
    const test='('+browserCheck.toString()+')().then(()=>document.querySelector("output").textContent="PASS: PNG JPEG WebP PDF").catch(error=>document.querySelector("output").textContent="FAIL "+error.message)'
    res.end(p==='/codec.js'?stripTypeScriptTypes(readFileSync('src/utils/verificationCodec.ts','utf8')):test)
    return
  }
  let file=resolve(out,'index.html')
  if(p==='/matrix'||p==='/matrix.js')file=resolve(here,p==='/matrix'?'matrix.html':'matrix.js')
  else if(/^\/assets\/[\w.-]+\.(?:js|css|webp|svg|png)$/.test(p))file=resolve(out,'.'+p)
  else if(['/client-init.js','/nevera-icon.webp','/nevera.webp','/favicon.png'].includes(p))file=resolve('public','.'+p)
  else if(p.startsWith('/api/')){res.writeHead(403).end();return}
  if(!existsSync(file)){res.writeHead(404).end();return}
  const mime={js:'text/javascript',css:'text/css',html:'text/html',webp:'image/webp',png:'image/png',svg:'image/svg+xml'}
  res.setHeader('Content-Type',mime[file.split('.').pop()]??'application/octet-stream')
  res.end(readFileSync(file))
})
server.listen(0,'127.0.0.1',()=>console.log('QA-only http://127.0.0.1:'+server.address().port+'/matrix'))
setTimeout(()=>process.exit(0),35*60000).unref()
process.stdin.on('data',s=>{if(s.toString().trim()==='stop')process.exit(0)})
