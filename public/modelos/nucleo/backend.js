(function (global) {
  'use strict';

  const cfg=global.SUPABASE_CONFIG||{};
  let syncTimer=null,syncChain=Promise.resolve(),pendingSnapshot=null,pendingBusinessId=null,pendingWaiters=[];
  const clone=value=>JSON.parse(JSON.stringify(value));

  function slugify(value){return String(value||'negocio').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')||`negocio-${Date.now()}`;}
  function resolveSlug(){
    const url=new URL(global.location.href);const querySlug=url.searchParams.get('b')||url.searchParams.get('r')||url.searchParams.get('negocio')||url.searchParams.get('restaurante');if(querySlug)return slugify(querySlug);
    const pathMatch=url.pathname.match(/\/(?:b|r)\/([a-z0-9-]+)/i);if(pathMatch)return slugify(pathMatch[1]);
    const host=url.hostname;if(host&&host!=='localhost'&&!/^\d+\.\d+\.\d+\.\d+$/.test(host)){const parts=host.split('.');if(parts.length>=3&&!['www','app','catalogo','cardapio'].includes(parts[0]))return slugify(parts[0]);}
    return slugify(cfg.defaultBusinessSlug||cfg.defaultRestaurantSlug||'forno-alto');
  }
  function resolveTemplate(){const url=new URL(global.location.href);const value=(url.searchParams.get('template')||url.searchParams.get('segmento')||'').toLowerCase();return global.MenuData?.BUSINESS_PROFILES?.[value]?value:'';}
  function isCloud(){return !!global.SupabaseApp?.isConfigured?.();}
  function client(){return global.SupabaseApp?.getClient?.()||null;}
  function dispatchSync(status,detail={}){const payload={detail:{status,...detail}};global.dispatchEvent(new CustomEvent('catalog:sync',payload));global.dispatchEvent(new CustomEvent('menu:sync',payload));}

  function mapProduct(row){return{_dbId:row.id,id:row.product_key,section:row.section,name:row.name,description:row.description||'',price:Number(row.price)||0,priceMode:row.metadata?.priceMode||((Number(row.price)||0)>0?'fixed':'quote'),metadata:row.metadata&&typeof row.metadata==='object'?row.metadata:{},image:row.image_url||'',media:Array.isArray(row.media)?row.media:[],attributes:Array.isArray(row.attributes)?row.attributes:[],highlight:!!row.highlight,available:row.available!==false,badges:Array.isArray(row.badges)?row.badges:[],variants:Array.isArray(row.variants)&&row.variants.length?row.variants:undefined,addons:Array.isArray(row.addons)&&row.addons.length?row.addons:undefined,sortOrder:Number(row.sort_order)||0};}
  function rowFromProduct(product,businessId,index=0){return{business_id:businessId,product_key:String(product.id),section:String(product.section||'outros'),name:String(product.name||'Produto'),description:String(product.description||''),price:Number(product.price)||0,image_url:String(product.image||product.media?.[0]||''),media:Array.isArray(product.media)?product.media:[],attributes:Array.isArray(product.attributes)?product.attributes:[],metadata:{...(product.metadata&&typeof product.metadata==='object'?product.metadata:{}),priceMode:['fixed','from','quote'].includes(product.priceMode)?product.priceMode:((Number(product.price)||0)>0?'fixed':'quote')},highlight:!!product.highlight,available:product.available!==false,badges:Array.isArray(product.badges)?product.badges:[],variants:Array.isArray(product.variants)?product.variants:[],addons:Array.isArray(product.addons)?product.addons:[],sort_order:Number.isFinite(Number(product.sortOrder))?Number(product.sortOrder):index};}
  function mergeBusiness(row,products){
    const config=clone(row.config||{});config.businessName=row.name||config.businessName||'Meu negócio';config.businessType=row.business_type||config.businessType||'food';config.businessSubtype=row.business_subtype||config.businessSubtype||global.MenuData.getBusinessProfile(config.businessType).label.toUpperCase();config.conversionMode=config.conversionMode||global.MenuData.getBusinessProfile(config.businessType).conversionMode;
    return global.MenuData.normalizeSnapshot({version:11,config,menu:(products||[]).map(mapProduct),meta:{businessId:row.id,slug:row.slug,published:row.is_published!==false,source:'supabase'}});
  }

  async function loadPublicCatalog(slug=resolveSlug()){
    const template=resolveTemplate();
    // Preview explícito sempre vence Supabase/localStorage. Isso torna ?template=... determinístico.
    if(template){
      const local=global.MenuData.getTemplateData(template);
      local.meta={...(local.meta||{}),slug,source:'local-template',template,preview:true};
      return local;
    }
    if(!isCloud()){
      const local=global.MenuData.getData();local.meta={...(local.meta||{}),slug,source:'local-demo'};return local;
    }
    try{
      const sb=client();const {data:rows,error}=await sb.from('businesses').select('id,slug,name,business_type,business_subtype,config,is_published').eq('slug',slug).eq('is_published',true).limit(1);if(error)throw error;const business=rows?.[0];if(!business)throw new Error(`Negócio “${slug}” não encontrado ou não publicado.`);
      const {data:products,error:productsError}=await sb.from('products').select('id,product_key,section,name,description,price,image_url,media,attributes,metadata,highlight,available,badges,variants,addons,sort_order').eq('business_id',business.id).order('sort_order',{ascending:true});if(productsError)throw productsError;return mergeBusiness(business,products||[]);
    }catch(error){if(cfg.fallbackToLocalDemo!==false){const local=global.MenuData.getData();local.meta={...(local.meta||{}),slug,source:'local-fallback',cloudError:error.message};return local;}throw error;}
  }

  async function getSession(){if(!isCloud())return null;const {data,error}=await client().auth.getSession();if(error)throw error;return data.session||null;}
  async function signIn(email,password){if(!isCloud())throw new Error('Configure o Supabase antes de usar o login em nuvem.');const {data,error}=await client().auth.signInWithPassword({email,password});if(error)throw error;return data;}
  async function signUp(email,password,fullName=''){if(!isCloud())throw new Error('Configure o Supabase antes de criar uma conta.');const {data,error}=await client().auth.signUp({email,password,options:{data:{full_name:String(fullName||'').trim()}}});if(error)throw error;return data;}
  async function signOut(){if(!isCloud())return;const {error}=await client().auth.signOut();if(error)throw error;}

  async function listBusinesses(){
    if(!isCloud())return[];const sb=client();const {data:sessionData}=await sb.auth.getSession();const userId=sessionData.session?.user?.id;if(!userId)return[];
    const {data:memberships,error}=await sb.from('business_members').select('business_id,role').eq('user_id',userId);if(error)throw error;const ids=[...new Set((memberships||[]).map(m=>m.business_id))];if(!ids.length)return[];
    const {data:businesses,error:businessError}=await sb.from('businesses').select('id,slug,name,business_type,business_subtype,is_published').in('id',ids).order('name');if(businessError)throw businessError;
    return (businesses||[]).map(b=>({...b,role:memberships.find(m=>m.business_id===b.id)?.role||'viewer'}));
  }
  async function loadAdminData(businessId){
    if(!isCloud())return global.MenuData.getData();const sb=client();const {data:rows,error}=await sb.from('businesses').select('id,slug,name,business_type,business_subtype,config,is_published').eq('id',businessId).limit(1);if(error)throw error;const business=rows?.[0];if(!business)throw new Error('Negócio não encontrado ou sem permissão.');
    const {data:products,error:productsError}=await sb.from('products').select('id,product_key,section,name,description,price,image_url,media,attributes,metadata,highlight,available,badges,variants,addons,sort_order').eq('business_id',business.id).order('sort_order',{ascending:true});if(productsError)throw productsError;return mergeBusiness(business,products||[]);
  }
  async function createBusiness({name,slug,businessType='food',businessSubtype='',seedDemo=true}){
    if(!isCloud())throw new Error('Configure o Supabase para criar negócios na nuvem.');const cleanSlug=slugify(slug||name);const defaultData=global.MenuData.getTemplate(businessType);defaultData.config.businessName=String(name||'Meu negócio').trim();defaultData.config.businessSubtype=String(businessSubtype||defaultData.config.businessSubtype).trim();
    const {data,error}=await client().rpc('create_business_for_current_user',{p_name:defaultData.config.businessName,p_slug:cleanSlug,p_business_type:businessType,p_business_subtype:defaultData.config.businessSubtype,p_config:defaultData.config});if(error)throw error;const created=Array.isArray(data)?data[0]:data;if(!created?.id)throw new Error('O negócio foi criado, mas o identificador não foi retornado.');if(seedDemo)await syncSnapshot(defaultData,created.id);return{...created,slug:cleanSlug};
  }

  async function syncSnapshot(snapshot,businessId){
    if(!isCloud()||!businessId)return snapshot;const sb=client();const data=global.MenuData.normalizeSnapshot(snapshot);const config=data.config||{};dispatchSync('syncing');
    const {error:businessError}=await sb.from('businesses').update({name:String(config.businessName||'Meu negócio'),business_type:String(config.businessType||'food'),business_subtype:String(config.businessSubtype||''),config,updated_at:new Date().toISOString()}).eq('id',businessId);if(businessError)throw businessError;
    const payload=(data.menu||[]).map((product,index)=>rowFromProduct(product,businessId,index));if(payload.length){const {error:upsertError}=await sb.from('products').upsert(payload,{onConflict:'business_id,product_key'});if(upsertError)throw upsertError;}
    const {data:existing,error:existingError}=await sb.from('products').select('id,product_key').eq('business_id',businessId);if(existingError)throw existingError;const wanted=new Set(payload.map(p=>p.product_key));const staleIds=(existing||[]).filter(row=>!wanted.has(row.product_key)).map(row=>row.id);if(staleIds.length){const {error:deleteError}=await sb.from('products').delete().in('id',staleIds);if(deleteError)throw deleteError;}
    dispatchSync('synced',{at:new Date().toISOString()});return data;
  }
  function queueSnapshotSync(snapshot,businessId){
    if(!isCloud()||!businessId)return Promise.resolve(snapshot);pendingSnapshot=clone(snapshot);pendingBusinessId=businessId;dispatchSync('pending');clearTimeout(syncTimer);const promise=new Promise((resolve,reject)=>pendingWaiters.push({resolve,reject}));syncTimer=setTimeout(()=>{const runSnapshot=pendingSnapshot,runBusinessId=pendingBusinessId,waiters=pendingWaiters.splice(0);pendingSnapshot=null;pendingBusinessId=null;syncChain=syncChain.catch(()=>undefined).then(()=>syncSnapshot(runSnapshot,runBusinessId)).then(result=>{waiters.forEach(w=>w.resolve(result));return result;}).catch(error=>{dispatchSync('error',{message:error.message});waiters.forEach(w=>w.reject(error));return undefined;});},350);return promise;
  }
  async function replaceBusinessData(snapshot,businessId){return syncSnapshot(snapshot,businessId);}
  async function uploadImage(file,businessId,kind='products'){
    if(!isCloud())throw new Error('O upload de arquivos exige o Supabase configurado.');if(!businessId)throw new Error('Selecione um negócio antes de enviar imagens.');if(!file)throw new Error('Selecione uma imagem.');const allowed=['image/jpeg','image/png','image/webp'];if(!allowed.includes(file.type))throw new Error('Use JPG, PNG ou WebP.');if(file.size>8*1024*1024)throw new Error('A imagem deve ter no máximo 8 MB.');const ext=({'image/jpeg':'jpg','image/png':'png','image/webp':'webp'})[file.type]||'jpg';const id=global.crypto?.randomUUID?.()||`${Date.now()}-${Math.random().toString(36).slice(2)}`;const path=`${businessId}/${slugify(kind)}/${id}.${ext}`;const bucket=cfg.storageBucket||'catalog-images';const sb=client();const {error}=await sb.storage.from(bucket).upload(path,file,{cacheControl:'3600',upsert:false,contentType:file.type});if(error)throw error;const {data}=sb.storage.from(bucket).getPublicUrl(path);if(!data?.publicUrl)throw new Error('Não foi possível obter a URL pública da imagem.');return data.publicUrl;
  }


  const INTERACTION_STORAGE_KEY='catalog_core_v2_interactions';
  function interactionBusinessKey(payload={}){return String(payload.businessKey||payload.businessId||payload.businessType||resolveTemplate()||'food');}
  function readLocalInteractions(){try{const raw=JSON.parse(localStorage.getItem(INTERACTION_STORAGE_KEY)||'[]');return Array.isArray(raw)?raw:[]}catch{return[]}}
  function writeLocalInteractions(rows){localStorage.setItem(INTERACTION_STORAGE_KEY,JSON.stringify(rows));return rows;}
  function nowMinus(minutes){return new Date(Date.now()-minutes*60000).toISOString();}
  function demoInteractions(type='food'){
    const common={business_key:type,business_type:type,source:'whatsapp'};
    const sets={
      food:[
        {id:'demo-food-1',record_type:'order',conversion_mode:'order_whatsapp',status:'new',customer_name:'Mariana',amount:126,items:[{name:'Pizza Margherita',qty:1},{name:'Pizza Pepperoni',qty:1}],metadata:{fulfillment:'Entrega',neighborhood:'Centro'},created_at:nowMinus(12)},
        {id:'demo-food-2',record_type:'order',conversion_mode:'order_whatsapp',status:'in_progress',customer_name:'Rafael',amount:74.5,items:[{name:'Pizza Trufada',qty:1}],metadata:{fulfillment:'Retirada'},created_at:nowMinus(48)},
        {id:'demo-food-3',record_type:'order',conversion_mode:'order_whatsapp',status:'done',customer_name:'Camila',amount:98,items:[{name:'Pizza Pepperoni',qty:1},{name:'Tiramisù',qty:1}],metadata:{fulfillment:'Entrega'},created_at:nowMinus(190)}
      ],
      retail:[
        {id:'demo-retail-1',record_type:'order',conversion_mode:'cart_whatsapp',status:'new',customer_name:'Ana',amount:329.8,items:[{name:'Vestido Midi Serena',qty:1},{name:'Blusa Linho Essencial',qty:1}],metadata:{intent:'Consulta de disponibilidade'},created_at:nowMinus(18)},
        {id:'demo-retail-2',record_type:'order',conversion_mode:'cart_whatsapp',status:'in_progress',customer_name:'Juliana',amount:189.9,items:[{name:'Vestido Midi Serena',qty:1}],metadata:{intent:'Confirmando tamanho M'},created_at:nowMinus(76)},
        {id:'demo-retail-3',record_type:'order',conversion_mode:'cart_whatsapp',status:'done',customer_name:'Bianca',amount:259.9,items:[{name:'Conjunto Alfaiataria',qty:1}],metadata:{intent:'Venda concluída'},created_at:nowMinus(310)}
      ],
      automotive:[
        {id:'demo-automotive-1',record_type:'lead',conversion_mode:'lead_whatsapp',status:'new',customer_name:'Contato via WhatsApp',amount:139900,items:[{name:'Toyota Corolla XEi 2.0',qty:1}],metadata:{intent:'Interesse no veículo'},created_at:nowMinus(9)},
        {id:'demo-automotive-2',record_type:'lead',conversion_mode:'lead_whatsapp',status:'in_progress',customer_name:'Contato via WhatsApp',amount:158900,items:[{name:'Jeep Compass Limited',qty:1}],metadata:{intent:'Condições e avaliação de troca'},created_at:nowMinus(64)},
        {id:'demo-automotive-3',record_type:'lead',conversion_mode:'lead_whatsapp',status:'done',customer_name:'Contato convertido',amount:129900,items:[{name:'Volkswagen Nivus Highline',qty:1}],metadata:{intent:'Negociação concluída'},created_at:nowMinus(1440)}
      ],
      services:[
        {id:'demo-services-1',record_type:'lead',conversion_mode:'service_quote',status:'new',customer_name:'Lucas',amount:790,items:[{name:'Vitrificação Cerâmica',qty:1}],metadata:{action:'Orçamento',context:'Civic preto 2021'},created_at:nowMinus(14)},
        {id:'demo-services-2',record_type:'lead',conversion_mode:'service_quote',status:'in_progress',customer_name:'Fernanda',amount:320,items:[{name:'Higienização Interna Premium',qty:1}],metadata:{action:'Agendar avaliação',preferred:'Amanhã • Tarde'},created_at:nowMinus(95)},
        {id:'demo-services-3',record_type:'lead',conversion_mode:'service_quote',status:'done',customer_name:'André',amount:180,items:[{name:'Lavagem Técnica Detalhada',qty:1}],metadata:{action:'Atendimento concluído'},created_at:nowMinus(510)}
      ]
    };
    return (sets[type]||sets.food).map(x=>({...common,...x,updated_at:x.created_at}));
  }
  function ensureLocalDemoInteractions(type='food'){
    const rows=readLocalInteractions(),existing=new Set(rows.map(r=>r.id)),seeds=demoInteractions(type).filter(r=>!existing.has(r.id));
    if(seeds.length)writeLocalInteractions([...seeds,...rows]);
    return [...seeds,...rows];
  }
  function normalizeInteraction(payload={}){
    const recordType=payload.recordType==='lead'?'lead':'order';
    const id=String(payload.id||global.crypto?.randomUUID?.()||`local-${Date.now()}-${Math.random().toString(36).slice(2)}`);
    return {id,business_id:payload.businessId||null,business_key:interactionBusinessKey(payload),business_type:String(payload.businessType||'food'),record_type:recordType,conversion_mode:String(payload.conversionMode||''),status:['new','in_progress','done','cancelled'].includes(payload.status)?payload.status:'new',customer_name:String(payload.customerName||'').trim()||(recordType==='lead'?'Contato via WhatsApp':'Cliente'),amount:Number(payload.amount)||0,items:Array.isArray(payload.items)?payload.items:[],metadata:payload.metadata&&typeof payload.metadata==='object'?payload.metadata:{},source:String(payload.source||'whatsapp'),created_at:payload.createdAt||new Date().toISOString(),updated_at:new Date().toISOString()};
  }
  async function captureInteraction(payload={}){
    const row=normalizeInteraction(payload);
    if(isCloud()&&payload.businessSlug&&!payload.preview){
      try{
        const {data,error}=await client().rpc('create_public_interaction',{p_business_slug:String(payload.businessSlug),p_record_type:row.record_type,p_conversion_mode:row.conversion_mode,p_customer_name:row.customer_name,p_amount:row.amount,p_items:row.items,p_metadata:row.metadata});
        if(error)throw error;return Array.isArray(data)?data[0]:data;
      }catch(error){console.warn('Não foi possível registrar a interação na nuvem:',error.message);return null;}
    }
    const rows=readLocalInteractions();writeLocalInteractions([row,...rows.filter(x=>x.id!==row.id)]);global.dispatchEvent(new CustomEvent('catalog:interaction',{detail:row}));return row;
  }
  async function listInteractions({businessId=null,businessKey='',businessType='food'}={}){
    if(isCloud()&&businessId){const {data,error}=await client().from('interactions').select('id,business_id,record_type,conversion_mode,status,customer_name,amount,items,metadata,source,created_at,updated_at').eq('business_id',businessId).order('created_at',{ascending:false}).limit(250);if(error)throw error;return data||[];}
    const key=String(businessKey||businessType||'food');const rows=ensureLocalDemoInteractions(String(businessType||'food'));return rows.filter(r=>String(r.business_key||'')===key||(!businessKey&&r.business_type===businessType)).sort((a,b)=>new Date(b.created_at)-new Date(a.created_at));
  }
  async function updateInteractionStatus(id,status,{businessId=null,businessKey=''}={}){
    if(!['new','in_progress','done','cancelled'].includes(status))throw new Error('Status inválido.');
    if(isCloud()&&businessId){const {data,error}=await client().from('interactions').update({status,updated_at:new Date().toISOString()}).eq('business_id',businessId).eq('id',id).select().limit(1);if(error)throw error;return data?.[0]||null;}
    const rows=readLocalInteractions(),index=rows.findIndex(r=>r.id===id&&(businessKey?String(r.business_key)===String(businessKey):true));if(index<0)throw new Error('Registro não encontrado.');rows[index]={...rows[index],status,updated_at:new Date().toISOString()};writeLocalInteractions(rows);return rows[index];
  }

  const BOOKING_STORAGE_KEY='catalog_core_v2_bookings';
  const BOOKING_DAY_KEYS=['sun','mon','tue','wed','thu','fri','sat'];
  function readLocalBookings(){try{const raw=JSON.parse(localStorage.getItem(BOOKING_STORAGE_KEY)||'[]');return Array.isArray(raw)?raw:[]}catch{return[]}}
  function writeLocalBookings(rows){localStorage.setItem(BOOKING_STORAGE_KEY,JSON.stringify(rows));return rows;}
  function localDateKey(date){const d=date instanceof Date?date:new Date(date);return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;}
  function localDateTime(date,time){return new Date(`${date}T${time}:00`)}
  function timeMinutes(value){const [h,m]=String(value||'00:00').split(':').map(Number);return h*60+(m||0)}
  function minutesTime(value){return `${String(Math.floor(value/60)).padStart(2,'0')}:${String(value%60).padStart(2,'0')}`}
  function overlaps(aStart,aEnd,bStart,bEnd){return aStart<bEnd&&bStart<aEnd}
  function ensureLocalDemoBookings(businessKey,businessType='services'){
    const rows=readLocalBookings();if(businessType!=='services'||rows.some(r=>r.business_key===businessKey))return rows;
    const make=(offset,time,id,name,service,status,phone)=>{const d=new Date();d.setDate(d.getDate()+offset);const date=localDateKey(d),start=localDateTime(date,time),end=new Date(start.getTime()+75*60000);return{id,business_key:businessKey,business_type:businessType,booking_type:'appointment',service_key:'higienizacao-interna',service_name:service,resource_key:'agenda-principal',customer_name:name,customer_phone:phone,customer_context:'Veículo de demonstração',guest_count:1,starts_at:start.toISOString(),ends_at:end.toISOString(),status,source:'demo',notes:'Registro ilustrativo do modo demonstração.',metadata:{demo:true},created_at:new Date(start.getTime()-86400000).toISOString(),updated_at:new Date().toISOString()}};
    const seeds=[make(1,'10:00','demo-booking-1','Lucas Almeida','Higienização Interna Premium','pending','(47) 99999-1001'),make(1,'14:00','demo-booking-2','Fernanda Costa','Lavagem Técnica Detalhada','confirmed','(47) 99999-1002'),make(2,'09:30','demo-booking-3','André Martins','Revitalização de Faróis','confirmed','(47) 99999-1003')];
    writeLocalBookings([...seeds,...rows]);return [...seeds,...rows];
  }
  function serviceDuration(service,settings={}){return Math.min(480,Math.max(15,Number(service?.metadata?.bookingDurationMinutes)||Number(settings.defaultDurationMinutes)||60))}
  function localSlots({date,service,config={},businessKey='services'}){
    const settings=config.bookingSettings||{},dayKey=BOOKING_DAY_KEYS[new Date(`${date}T12:00:00`).getDay()],hours=settings.hours?.[dayKey];
    if(settings.enabled===false)return[];
    if(!hours||hours.closed||!hours.open||!hours.close)return[];
    const duration=serviceDuration(service,settings),buffer=Math.max(0,Number(settings.bufferMinutes)||0),step=[15,30,60].includes(Number(settings.slotIntervalMinutes))?Number(settings.slotIntervalMinutes):30;
    const open=timeMinutes(hours.open),close=timeMinutes(hours.close),now=new Date(),minStart=now.getTime()+Math.max(0,Number(settings.minNoticeMinutes)||0)*60000,maxStart=now.getTime()+Math.max(1,Number(settings.maxAdvanceDays)||45)*86400000;
    const resources=(Array.isArray(settings.resources)?settings.resources:[]).filter(r=>r&&r.active!==false&&String(r.id||'').trim());if(!resources.length)return[];
    const rows=ensureLocalDemoBookings(businessKey,config.businessType||'services'),active=rows.filter(r=>r.business_key===businessKey&&['pending','confirmed'].includes(r.status));
    const exceptions=Array.isArray(settings.exceptions)?settings.exceptions:[],result=[];
    for(let minute=open;minute+duration<=close;minute+=step){
      const start=localDateTime(date,minutesTime(minute)),end=new Date(start.getTime()+(duration+buffer)*60000);if(start.getTime()<minStart||start.getTime()>maxStart)continue;
      const blocked=exceptions.some(x=>x.date===date&&(x.allDay||(!x.start||!x.end)||overlaps(start.getTime(),end.getTime(),localDateTime(date,x.start).getTime(),localDateTime(date,x.end).getTime())));if(blocked)continue;
      const resource=resources.find(r=>!active.some(b=>b.resource_key===r.id&&overlaps(start.getTime(),end.getTime(),new Date(b.starts_at).getTime(),new Date(b.ends_at).getTime())));if(!resource)continue;
      result.push({local_start:`${date}T${minutesTime(minute)}:00`,label:minutesTime(minute),resource_key:resource.id});
    }
    return result;
  }
  async function getPublicBookingSlots({businessSlug=resolveSlug(),businessKey='services',businessType='services',serviceKey,date,config={},service=null,preview=false}={}){
    if(!/^\d{4}-\d{2}-\d{2}$/.test(String(date||'')))throw new Error('Escolha uma data válida.');
    if(isCloud()&&businessSlug&&!preview){const {data,error}=await client().rpc('get_public_booking_slots',{p_business_slug:String(businessSlug),p_service_key:String(serviceKey||''),p_date:String(date)});if(error)throw error;return (data||[]).map(x=>({local_start:x.local_start||x.slot_local||x.slot_time,label:x.label||String(x.local_start||x.slot_local||x.slot_time||'').slice(11,16),resource_key:x.resource_key||''}));}
    return localSlots({date,service,config,businessKey});
  }
  async function createPublicBooking({businessSlug=resolveSlug(),businessKey='services',businessType='services',serviceKey,serviceName,startsAt,customerName,customerPhone,customerContext='',notes='',config={},service=null,preview=false}={}){
    if(!String(customerName||'').trim())throw new Error('Informe seu nome.');
    if(String(customerPhone||'').replace(/\D/g,'').length<10)throw new Error('Informe um telefone com DDD.');
    if(isCloud()&&businessSlug&&!preview){const {data,error}=await client().rpc('create_public_booking',{p_business_slug:String(businessSlug),p_service_key:String(serviceKey||''),p_start_local:String(startsAt||''),p_customer_name:String(customerName).trim(),p_customer_phone:String(customerPhone).trim(),p_customer_context:String(customerContext||'').trim(),p_notes:String(notes||'').trim()});if(error)throw error;return Array.isArray(data)?data[0]:data;}
    const date=String(startsAt||'').slice(0,10),slot=String(startsAt||'').slice(0,16),slots=localSlots({date,service,config,businessKey}),available=slots.find(x=>x.local_start.slice(0,16)===slot);if(!available)throw new Error('Este horário acabou de ficar indisponível. Escolha outro horário.');
    const duration=serviceDuration(service,config.bookingSettings||{}),buffer=Math.max(0,Number(config.bookingSettings?.bufferMinutes)||0),start=localDateTime(date,slot.slice(11,16)),end=new Date(start.getTime()+(duration+buffer)*60000),now=new Date();
    const row={id:global.crypto?.randomUUID?.()||`local-booking-${Date.now()}-${Math.random().toString(36).slice(2)}`,business_key:businessKey,business_type:businessType,booking_type:'appointment',service_key:String(serviceKey||''),service_name:String(serviceName||service?.name||'Serviço'),resource_key:available.resource_key,customer_name:String(customerName).trim(),customer_phone:String(customerPhone).trim(),customer_context:String(customerContext||'').trim(),guest_count:1,starts_at:start.toISOString(),ends_at:end.toISOString(),status:'pending',source:'public',notes:String(notes||'').trim(),metadata:{demo:!!preview,duration_minutes:duration,buffer_minutes:buffer},created_at:now.toISOString(),updated_at:now.toISOString()};
    const rows=readLocalBookings();writeLocalBookings([row,...rows]);global.dispatchEvent(new CustomEvent('catalog:booking',{detail:row}));return row;
  }
  async function listBookings({businessId=null,businessKey='',businessType='services',from=null,to=null}={}){
    if(isCloud()&&businessId){let query=client().from('bookings').select('id,business_id,booking_type,service_key,service_name,resource_key,customer_name,customer_phone,customer_context,guest_count,starts_at,ends_at,status,source,notes,metadata,created_at,updated_at').eq('business_id',businessId).order('starts_at',{ascending:true}).limit(500);if(from)query=query.gte('starts_at',from);if(to)query=query.lt('starts_at',to);const {data,error}=await query;if(error)throw error;return data||[];}
    const key=String(businessKey||businessType||'services'),rows=ensureLocalDemoBookings(key,businessType);return rows.filter(r=>String(r.business_key||'')===key&&(!from||new Date(r.starts_at)>=new Date(from))&&(!to||new Date(r.starts_at)<new Date(to))).sort((a,b)=>new Date(a.starts_at)-new Date(b.starts_at));
  }
  async function updateBookingStatus(id,status,{businessId=null,businessKey=''}={}){
    if(!['pending','confirmed','completed','cancelled','rejected'].includes(status))throw new Error('Status de agendamento inválido.');
    if(isCloud()&&businessId){const {data,error}=await client().from('bookings').update({status,updated_at:new Date().toISOString()}).eq('business_id',businessId).eq('id',id).select().limit(1);if(error)throw error;if(!data?.[0])throw new Error('Agendamento não encontrado ou sem permissão para alterar.');return data[0];}
    const rows=readLocalBookings(),index=rows.findIndex(r=>r.id===id&&(!businessKey||String(r.business_key)===String(businessKey)));if(index<0)throw new Error('Agendamento não encontrado.');rows[index]={...rows[index],status,updated_at:new Date().toISOString()};writeLocalBookings(rows);return rows[index];
  }

  global.MenuBackend={isCloud,resolveSlug,resolveTemplate,loadPublicCatalog,getSession,signIn,signUp,signOut,listBusinesses,loadAdminData,createBusiness,syncSnapshot,queueSnapshotSync,replaceBusinessData,uploadImage,captureInteraction,listInteractions,updateInteractionStatus,getPublicBookingSlots,createPublicBooking,listBookings,updateBookingStatus,slugify,
    loadPublicMenu:loadPublicCatalog,listRestaurants:listBusinesses,createRestaurant:createBusiness,replaceRestaurantData:replaceBusinessData};
})(window);
