(function(global){
  'use strict';

  const STORAGE_KEY='webfun_catalog_core_v1';
  const TEMPLATE_STORAGE_PREFIX='catalog_core_v2_template_';
  const LEGACY_KEYS=['fornoalto_catalog_v6','fornoalto_catalog_v5'];
  const VERSION=11;

  const BUSINESS_PROFILES={
    food:{
      id:'food',label:'Alimentação',icon:'🍕',documentLabel:'Cardápio Digital',catalogLabel:'Cardápio',catalogKicker:'MENU',highlightsKicker:'MAIS PEDIDOS',highlightsTitle:'Favoritos da casa',highlightsCopy:'Receitas que representam a cozinha e sempre voltam para a mesa.',
      searchPlaceholder:'Buscar pizza, entrada, bebida ou sobremesa...',primaryCta:'Fazer pedido',secondaryCta:'Explorar menu',cartLabel:'Seu pedido',cartTitle:'Pedido',singleAction:'Pedir só este',addAction:'Adicionar',checkoutAction:'Enviar pedido no WhatsApp',modalKicker:'ESCOLHA DO SEU JEITO',pricePrefix:'a partir de',
      conversionMode:'order_whatsapp',features:{cart:true,hours:true,fulfillment:true,delivery:true,addons:true,variants:true,attributes:false,upsell:true}
    },
    retail:{
      id:'retail',label:'Varejo',icon:'👗',documentLabel:'Vitrine Digital',catalogLabel:'Coleção',catalogKicker:'COLEÇÃO',highlightsKicker:'EM DESTAQUE',highlightsTitle:'Escolhas que vestem bem',highlightsCopy:'Novidades, best-sellers e peças selecionadas para você.',
      searchPlaceholder:'Buscar produto, coleção, cor ou tamanho...',primaryCta:'Ver coleção',secondaryCta:'Novidades',cartLabel:'Sua sacola',cartTitle:'Sacola',singleAction:'Comprar este',addAction:'Adicionar',checkoutAction:'Enviar sacola no WhatsApp',modalKicker:'ESCOLHA SUA OPÇÃO',pricePrefix:'',
      conversionMode:'cart_whatsapp',features:{cart:true,hours:false,fulfillment:false,delivery:false,addons:false,variants:true,attributes:true,upsell:true}
    },
    automotive:{
      id:'automotive',label:'Veículos',icon:'🚗',documentLabel:'Estoque Digital',catalogLabel:'Estoque',catalogKicker:'ESTOQUE',highlightsKicker:'SELEÇÃO ESPECIAL',highlightsTitle:'Veículos em destaque',highlightsCopy:'Modelos selecionados e prontos para uma nova história.',
      searchPlaceholder:'Buscar marca, modelo, ano ou câmbio...',primaryCta:'Ver estoque',secondaryCta:'Destaques',cartLabel:'Interesses',cartTitle:'Interesses',singleAction:'Tenho interesse',addAction:'Ver detalhes',checkoutAction:'Falar no WhatsApp',modalKicker:'DETALHES DO VEÍCULO',pricePrefix:'',
      conversionMode:'lead_whatsapp',features:{cart:false,hours:false,fulfillment:false,delivery:false,addons:false,variants:false,attributes:true,upsell:false}
    },
    services:{
      id:'services',label:'Serviços',icon:'✦',documentLabel:'Serviços Digitais',catalogLabel:'Serviços',catalogKicker:'SERVIÇOS',highlightsKicker:'MAIS PROCURADOS',highlightsTitle:'Cuidado em cada detalhe',highlightsCopy:'Serviços selecionados para valorizar, proteger e transformar seu veículo.',
      searchPlaceholder:'Buscar serviço, cuidado ou necessidade...',primaryCta:'Ver serviços',secondaryCta:'Mais procurados',cartLabel:'Solicitação',cartTitle:'Solicitação',singleAction:'Solicitar orçamento',addAction:'Conhecer serviço',checkoutAction:'Falar com especialista',modalKicker:'DETALHES DO SERVIÇO',pricePrefix:'',
      conversionMode:'service_quote',features:{cart:false,hours:false,fulfillment:false,delivery:false,addons:false,variants:false,attributes:true,upsell:false,serviceLead:true}
    }
  };

  const PIZZA_SIZES=[
    {id:'p',name:'Pequena • 4 fatias',delta:-5},
    {id:'m',name:'Média • 6 fatias',delta:0,default:true},
    {id:'g',name:'Grande • 8 fatias',delta:8}
  ];
  const PIZZA_ADDONS=[
    {id:'borda-catupiry',name:'Borda de Catupiry',price:6},
    {id:'borda-cheddar',name:'Borda de Cheddar',price:6},
    {id:'bacon',name:'Bacon crocante',price:5},
    {id:'queijo',name:'Queijo extra',price:4.5}
  ];

  const SHARED_HOURS={
    mon:{closed:true},tue:{open:'18:00',close:'23:30'},wed:{open:'18:00',close:'23:30'},thu:{open:'18:00',close:'23:30'},fri:{open:'18:00',close:'00:30'},sat:{open:'18:00',close:'00:30'},sun:{open:'18:00',close:'23:00'}
  };

  const DEFAULT_BOOKING_HOURS={
    mon:{open:'09:00',close:'18:00',closed:false},tue:{open:'09:00',close:'18:00',closed:false},wed:{open:'09:00',close:'18:00',closed:false},thu:{open:'09:00',close:'18:00',closed:false},fri:{open:'09:00',close:'18:00',closed:false},sat:{open:'09:00',close:'13:00',closed:false},sun:{closed:true}
  };
  function defaultBookingSettings(enabled=false){return{enabled,slotIntervalMinutes:30,defaultDurationMinutes:60,bufferMinutes:15,minNoticeMinutes:120,maxAdvanceDays:45,hours:clone(DEFAULT_BOOKING_HOURS),resources:[{id:'agenda-principal',name:'Agenda principal',active:true}],exceptions:[]};}

  const TEMPLATES={
    food:{
      version:VERSION,
      config:{
        businessName:'Forno Alto',businessType:'food',businessSubtype:'PIZZARIA',conversionMode:'order_whatsapp',logoImage:'',whatsapp:'5511999999999',timeZone:'America/Sao_Paulo',deliveryFee:7.90,freeDeliveryThreshold:120,
        accent:'#c94f32',accent2:'#f0c19f',heroKicker:'COZINHA ARTESANAL · FORNO ACESO',heroTitle:'Pizza feita com tempo.',heroHighlight:'Sabor que chega inteiro.',heroCopy:'Fermentação longa, ingredientes bem escolhidos e receitas preparadas para transformar um pedido simples em uma boa noite.',heroImage:'https://images.unsplash.com/photo-1574071318508-1cdbab80d002?auto=format&fit=crop&w=1800&q=88',openingHours:SHARED_HOURS,
        benefits:[
          {icon:'48h',label:'Fermentação longa',text:'Massa leve, saborosa e feita com tempo'},
          {icon:'♨',label:'Forno bem quente',text:'Borda marcada e ingredientes no ponto'},
          {icon:'↗',label:'Pedido direto',text:'Escolha, personalize e envie no WhatsApp'}
        ],
        sections:[{id:'pizzas',label:'Pizzas',icon:'🍕',enabled:true},{id:'entradas',label:'Entradas',icon:'🥖',enabled:true},{id:'bebidas',label:'Bebidas',icon:'🥤',enabled:true},{id:'sobremesas',label:'Sobremesas',icon:'🍰',enabled:true},{id:'combos',label:'Combos',icon:'🔥',enabled:true}],
        upsellSections:['bebidas','sobremesas','entradas']
      },
      menu:[
        {id:'margherita',section:'pizzas',name:'Margherita da Casa',description:'Molho de tomate assado, mozzarella fior di latte, manjericão fresco e azeite extravirgem.',price:42,image:'https://images.unsplash.com/photo-1574071318508-1cdbab80d002?auto=format&fit=crop&w=1200&q=85',highlight:true,available:true,badges:['mais pedido'],variants:PIZZA_SIZES,addons:PIZZA_ADDONS},
        {id:'pepperoni',section:'pizzas',name:'Pepperoni Picante',description:'Mozzarella derretida, pepperoni tostado nas bordas, tomate e um toque suave de pimenta.',price:47.90,image:'https://images.unsplash.com/photo-1628840042765-356cda07504e?auto=format&fit=crop&w=1200&q=85',highlight:true,available:true,badges:['mais pedido','promoção'],variants:PIZZA_SIZES,addons:PIZZA_ADDONS},
        {id:'trufa',section:'pizzas',name:'Funghi & Trufa',description:'Cogumelos salteados, mozzarella, parmesão, rúcula e finalização com creme de trufa.',price:54.50,image:'https://images.unsplash.com/photo-1579751626657-72bc17010498?auto=format&fit=crop&w=1200&q=85',highlight:true,available:true,badges:['novidade'],variants:PIZZA_SIZES,addons:PIZZA_ADDONS},
        {id:'parma-burrata',section:'pizzas',name:'Parma & Burrata',description:'Molho artesanal, mozzarella, presunto parma, burrata cremosa e folhas de manjericão.',price:58.90,image:'https://images.unsplash.com/photo-1565299624946-b28f40a0ae38?auto=format&fit=crop&w=1200&q=85',highlight:false,available:true,badges:['novidade'],variants:PIZZA_SIZES,addons:PIZZA_ADDONS},
        {id:'burrata',section:'entradas',name:'Burrata Cremosa',description:'Burrata fresca, tomate confit, pesto de manjericão e pão tostado.',price:31.90,image:'https://images.unsplash.com/photo-1625944525533-473f1a3d54e7?auto=format&fit=crop&w=1200&q=85',highlight:true,available:true,badges:['mais pedido'],addons:[{id:'pao-extra',name:'Pão tostado extra',price:5.5},{id:'parma',name:'Presunto parma',price:9}]},
        {id:'coca',section:'bebidas',name:'Coca-Cola',description:'Bem gelada. A parceira clássica de uma pizza saindo do forno.',price:7.50,image:'https://images.unsplash.com/photo-1622483767028-3f66f32aef97?auto=format&fit=crop&w=1200&q=85',highlight:false,available:true,badges:[],variants:[{id:'lata',name:'Lata 350 ml',delta:0,default:true},{id:'1l',name:'Garrafa 1 L',delta:5.5}]},
        {id:'limonada',section:'bebidas',name:'Limonada Siciliana',description:'Limão-siciliano, gelo, toque de açúcar e frescor na medida.',price:11.80,image:'https://images.unsplash.com/photo-1621263764928-df1444c5e859?auto=format&fit=crop&w=1200&q=85',highlight:false,available:true,badges:['novidade']},
        {id:'tiramisu',section:'sobremesas',name:'Tiramisù',description:'Camadas cremosas de mascarpone, café intenso, cacau e biscoitos macios.',price:19.90,image:'https://images.unsplash.com/photo-1571877227200-a0d98ea607e9?auto=format&fit=crop&w=1200&q=85',highlight:false,available:true,badges:['mais pedido']},
        {id:'combo-familia',section:'combos',name:'Combo Família',description:'2 pizzas grandes, Coca-Cola 2 L e focaccia. Feito para uma noite de pizza em família.',price:129.90,image:'https://images.unsplash.com/photo-1565299507177-b0ac66763828?auto=format&fit=crop&w=1200&q=85',highlight:false,available:true,badges:['novidade']}
      ]
    },
    retail:{
      version:VERSION,
      config:{
        businessName:'Áurea Store',businessType:'retail',businessSubtype:'MODA FEMININA',conversionMode:'cart_whatsapp',logoImage:'',whatsapp:'5511999999999',timeZone:'America/Sao_Paulo',deliveryFee:0,freeDeliveryThreshold:0,
        accent:'#876b55',accent2:'#e1cdbb',heroKicker:'NOVA COLEÇÃO',heroTitle:'Essenciais contemporâneos',heroHighlight:'para vestir bem todos os dias.',heroCopy:'Peças versáteis, caimento impecável e uma curadoria pensada para acompanhar sua rotina.',heroImage:'https://images.unsplash.com/photo-1445205170230-053b83016050?auto=format&fit=crop&w=1800&q=88',openingHours:{},
        sections:[{id:'novidades',label:'Novidades',icon:'✦',enabled:true},{id:'vestidos',label:'Vestidos',icon:'◫',enabled:true},{id:'alfaiataria',label:'Alfaiataria',icon:'◇',enabled:true},{id:'basicos',label:'Essenciais',icon:'○',enabled:true}],upsellSections:['novidades','basicos']
      },
      menu:[
        {id:'vestido-serena',section:'novidades',name:'Vestido Midi Serena',description:'Modelagem fluida, alças delicadas e tecido de toque macio para composições elegantes.',price:189.90,image:'https://images.unsplash.com/photo-1566174053879-31528523f8ae?auto=format&fit=crop&w=1200&q=85',highlight:true,available:true,badges:['novidade'],variants:[{id:'p',name:'P',delta:0},{id:'m',name:'M',delta:0,default:true},{id:'g',name:'G',delta:0}],attributes:[{label:'Material',value:'Viscose premium'},{label:'Cores',value:'Preto • Areia'}]},
        {id:'blazer-aurora',section:'alfaiataria',name:'Blazer Aurora',description:'Alfaiataria leve com corte estruturado e acabamento minimalista.',price:249.90,image:'https://images.unsplash.com/photo-1594633312681-425c7b97ccd1?auto=format&fit=crop&w=1200&q=85',highlight:true,available:true,badges:['mais pedido'],variants:[{id:'p',name:'P',delta:0},{id:'m',name:'M',delta:0,default:true},{id:'g',name:'G',delta:0}],attributes:[{label:'Tecido',value:'Alfaiataria soft'},{label:'Cor',value:'Off white'}]},
        {id:'calca-lina',section:'alfaiataria',name:'Calça Lina',description:'Cintura alta, pernas retas e caimento elegante para produções do trabalho ao jantar.',price:179.90,image:'https://images.unsplash.com/photo-1594633313593-bab3825d0caf?auto=format&fit=crop&w=1200&q=85',highlight:true,available:true,badges:[],variants:[{id:'36',name:'36',delta:0},{id:'38',name:'38',delta:0,default:true},{id:'40',name:'40',delta:0},{id:'42',name:'42',delta:0}]},
        {id:'camiseta-essencial',section:'basicos',name:'Camiseta Essencial',description:'Algodão encorpado, gola firme e shape levemente amplo.',price:79.90,image:'https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?auto=format&fit=crop&w=1200&q=85',highlight:true,available:true,badges:['promoção'],variants:[{id:'p',name:'P',delta:0},{id:'m',name:'M',delta:0,default:true},{id:'g',name:'G',delta:0}]}
      ]
    },
    automotive:{
      version:VERSION,
      config:{
        businessName:'Nova Motors',businessType:'automotive',businessSubtype:'REVENDA DE VEÍCULOS',conversionMode:'lead_whatsapp',logoImage:'',whatsapp:'5511999999999',timeZone:'America/Sao_Paulo',deliveryFee:0,freeDeliveryThreshold:0,
        accent:'#2f7df6',accent2:'#8bb8ff',heroKicker:'SELEÇÃO, PROCEDÊNCIA E ATENDIMENTO',heroTitle:'Seu próximo veículo',heroHighlight:'começa por uma boa escolha.',heroCopy:'Explore seminovos selecionados, compare os principais dados e fale direto com a equipe para consultar condições.',heroImage:'https://images.unsplash.com/photo-1492144534655-ae79c964c9d7?auto=format&fit=crop&w=1800&q=88',openingHours:{},
        benefits:[
          {icon:'✓',label:'Seleção criteriosa',text:'Informações claras para comparar'},
          {icon:'↗',label:'Avalie seu usado',text:'Consulte possibilidades de troca'},
          {icon:'◌',label:'Condições de compra',text:'Fale direto com a equipe'}
        ],
        sections:[{id:'seminovos',label:'Seminovos',icon:'🚘',enabled:true},{id:'suvs',label:'SUVs',icon:'◈',enabled:true},{id:'sedans',label:'Sedans',icon:'◇',enabled:true},{id:'utilitarios',label:'Utilitários',icon:'▣',enabled:true}]
      },
      menu:[
        {id:'corolla-xei-2024',section:'sedans',name:'Toyota Corolla XEi 2.0',description:'Sedan completo, excelente estado de conservação e revisões em dia.',price:139900,image:'https://images.unsplash.com/photo-1623869675781-80aa31012a5a?auto=format&fit=crop&w=1200&q=85',media:['https://images.unsplash.com/photo-1623869675781-80aa31012a5a?auto=format&fit=crop&w=1200&q=85'],highlight:true,available:true,badges:['destaque'],attributes:[{label:'Ano',value:'2023/2024'},{label:'Km',value:'32.400 km'},{label:'Câmbio',value:'Automático'},{label:'Combustível',value:'Flex'}]},
        {id:'compass-limited-2023',section:'suvs',name:'Jeep Compass Limited',description:'SUV premium, interior refinado, ótimo pacote de tecnologia e segurança.',price:158900,image:'https://images.unsplash.com/photo-1519641471654-76ce0107ad1b?auto=format&fit=crop&w=1200&q=85',highlight:true,available:true,badges:['novidade'],attributes:[{label:'Ano',value:'2022/2023'},{label:'Km',value:'41.800 km'},{label:'Câmbio',value:'Automático'},{label:'Combustível',value:'Flex'}]},
        {id:'nivus-highline-2024',section:'suvs',name:'Volkswagen Nivus Highline',description:'Design esportivo, painel digital e excelente equilíbrio entre desempenho e consumo.',price:129900,image:'https://images.unsplash.com/photo-1503736334956-4c8f8e92946d?auto=format&fit=crop&w=1200&q=85',highlight:true,available:true,badges:[],attributes:[{label:'Ano',value:'2023/2024'},{label:'Km',value:'28.100 km'},{label:'Câmbio',value:'Automático'},{label:'Motor',value:'1.0 TSI'}]},
        {id:'strada-volcano-2024',section:'utilitarios',name:'Fiat Strada Volcano',description:'Versátil para trabalho e lazer, cabine dupla e ótima liquidez de mercado.',price:119900,image:'https://images.unsplash.com/photo-1551830820-330a71b99659?auto=format&fit=crop&w=1200&q=85',highlight:true,available:true,badges:['mais pedido'],attributes:[{label:'Ano',value:'2023/2024'},{label:'Km',value:'19.700 km'},{label:'Câmbio',value:'CVT'},{label:'Combustível',value:'Flex'}]}
      ]
    },
    services:{
      version:VERSION,
      config:{
        businessName:'Atelier 86',businessType:'services',businessSubtype:'ESTÉTICA AUTOMOTIVA',conversionMode:'service_quote',logoImage:'',whatsapp:'5511999999999',timeZone:'America/Sao_Paulo',deliveryFee:0,freeDeliveryThreshold:0,
        accent:'#c8a46a',accent2:'#e5cfaa',heroKicker:'ESTÉTICA AUTOMOTIVA · CUIDADO ESPECIALIZADO',heroTitle:'Seu carro merece',heroHighlight:'um cuidado à altura.',heroCopy:'Estética automotiva premium com processos técnicos, produtos selecionados e atendimento consultivo para cada necessidade.',heroImage:'https://images.unsplash.com/photo-1607860108855-64acf2078ed9?auto=format&fit=crop&w=1800&q=88',openingHours:{},bookingSettings:defaultBookingSettings(true),
        benefits:[
          {icon:'✓',label:'Avaliação personalizada',text:'Indicamos o processo certo para cada veículo'},
          {icon:'◇',label:'Processo técnico',text:'Etapas claras, produtos profissionais e atenção aos detalhes'},
          {icon:'↗',label:'Atendimento direto',text:'Orçamento e agendamento pelo WhatsApp'}
        ],
        sections:[{id:'protecao',label:'Proteção',icon:'◇',enabled:true},{id:'correcao',label:'Correção',icon:'✦',enabled:true},{id:'interior',label:'Interior',icon:'◌',enabled:true},{id:'cuidados',label:'Cuidados',icon:'✓',enabled:true}]
      },
      menu:[
        {id:'vitrificacao-ceramica',section:'protecao',name:'Vitrificação Cerâmica',description:'Proteção de longa duração com brilho profundo, toque liso e maior resistência às agressões do uso diário.',price:790,priceMode:'from',image:'https://images.unsplash.com/photo-1608506375591-b90e1f955e4b?auto=format&fit=crop&w=1200&q=85',highlight:true,available:true,badges:['mais procurado'],metadata:{duration:'1–2 dias',bookingDurationMinutes:60,leadMode:'quote'},attributes:[{label:'Duração',value:'1–2 dias'},{label:'Indicado para',value:'Proteção e brilho'}]},
        {id:'polimento-tecnico',section:'correcao',name:'Polimento Técnico',description:'Correção controlada de marcas, hologramas e perda de brilho para recuperar profundidade e acabamento da pintura.',price:450,priceMode:'from',image:'https://images.unsplash.com/photo-1507136566006-cfc505b114fc?auto=format&fit=crop&w=1200&q=85',highlight:true,available:true,badges:['destaque'],metadata:{duration:'6–8 horas',bookingDurationMinutes:60,leadMode:'quote'},attributes:[{label:'Duração',value:'6–8 horas'},{label:'Foco',value:'Correção de pintura'}]},
        {id:'higienizacao-interna',section:'interior',name:'Higienização Interna Premium',description:'Limpeza técnica de bancos, carpetes, painéis e áreas de contato com acabamento cuidadoso e atenção aos materiais.',price:320,priceMode:'from',image:'https://images.unsplash.com/photo-1520340356584-f9917d1eea6f?auto=format&fit=crop&w=1200&q=85',highlight:true,available:true,badges:['mais procurado'],metadata:{duration:'4–6 horas',bookingDurationMinutes:60,leadMode:'schedule'},attributes:[{label:'Duração',value:'4–6 horas'},{label:'Inclui',value:'Interior completo'}]},
        {id:'lavagem-tecnica',section:'cuidados',name:'Lavagem Técnica Detalhada',description:'Lavagem segura por etapas, descontaminação leve e acabamento para preservar pintura, rodas e detalhes.',price:180,priceMode:'fixed',image:'https://images.unsplash.com/photo-1607860108855-64acf2078ed9?auto=format&fit=crop&w=1200&q=85',highlight:true,available:true,badges:['agendamento'],metadata:{duration:'2–3 horas',bookingDurationMinutes:60,leadMode:'schedule'},attributes:[{label:'Duração',value:'2–3 horas'},{label:'Atendimento',value:'Com hora marcada'}]},
        {id:'revitalizacao-farois',section:'correcao',name:'Revitalização de Faróis',description:'Recuperação estética da lente para melhorar transparência, acabamento e aparência do conjunto óptico.',price:160,priceMode:'fixed',image:'https://images.unsplash.com/photo-1486262715619-67b85e0b08d3?auto=format&fit=crop&w=1200&q=85',highlight:false,available:true,badges:[],metadata:{duration:'1–2 horas',bookingDurationMinutes:30,leadMode:'schedule'},attributes:[{label:'Duração',value:'1–2 horas'},{label:'Processo',value:'Restauração técnica'}]},
        {id:'descontaminacao-pintura',section:'cuidados',name:'Descontaminação de Pintura',description:'Remoção técnica de contaminantes aderidos à superfície antes de proteção, polimento ou manutenção.',price:0,priceMode:'quote',image:'https://images.unsplash.com/photo-1551830820-330a71b99659?auto=format&fit=crop&w=1200&q=85',highlight:false,available:true,badges:['sob avaliação'],metadata:{duration:'Sob avaliação',bookingDurationMinutes:30,leadMode:'quote'},attributes:[{label:'Valor',value:'Após avaliação'},{label:'Indicado para',value:'Pintura áspera ou contaminada'}]}
      ]
    }
  };

  function clone(value){return JSON.parse(JSON.stringify(value));}
  function safeParse(value){try{return JSON.parse(value)}catch{return null}}
  function slugify(value){return String(value||'item').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')||`item-${Date.now()}`;}
  function getBusinessProfile(type){return BUSINESS_PROFILES[type]||BUSINESS_PROFILES.food;}
  function getTemplate(type='food'){return clone(TEMPLATES[type]||TEMPLATES.food);}
  function getTemplateData(type='food'){
    const key=TEMPLATE_STORAGE_PREFIX+type,saved=safeParse(localStorage.getItem(key));
    if(saved&&saved.config&&saved.config.businessType===type&&Array.isArray(saved.menu))return normalizeSnapshot(saved);
    return getTemplate(type);
  }
  function saveTemplateData(type,data){const clean=normalizeSnapshot(data);const key=TEMPLATE_STORAGE_PREFIX+(clean.config.businessType||type||'food');localStorage.setItem(key,JSON.stringify(clean));return clean;}
  function resetTemplateData(type='food'){localStorage.removeItem(TEMPLATE_STORAGE_PREFIX+type);return getTemplate(type);}

  function normalizeSnapshot(input){
    const data=clone(input||{});data.version=VERSION;data.config=data.config||{};data.menu=Array.isArray(data.menu)?data.menu:[];
    const c=data.config;
    c.businessName=c.businessName||c.restaurantName||'Meu negócio';
    c.businessType=BUSINESS_PROFILES[c.businessType]?c.businessType:'food';
    c.businessSubtype=c.businessSubtype||c.restaurantType||getBusinessProfile(c.businessType).label.toUpperCase();
    c.conversionMode=c.conversionMode||getBusinessProfile(c.businessType).conversionMode;
    c.restaurantName=c.businessName;c.restaurantType=c.businessSubtype;
    c.sections=Array.isArray(c.sections)?c.sections:[];
    c.openingHours=c.openingHours||{};
    const bookingDefaults=defaultBookingSettings(c.businessType==='services');
    const bookingInput=c.bookingSettings&&typeof c.bookingSettings==='object'?c.bookingSettings:{};
    c.bookingSettings={...bookingDefaults,...bookingInput,hours:{...bookingDefaults.hours,...(bookingInput.hours||{})},resources:Array.isArray(bookingInput.resources)&&bookingInput.resources.length?bookingInput.resources:bookingDefaults.resources,exceptions:Array.isArray(bookingInput.exceptions)?bookingInput.exceptions:[]};
    c.bookingSettings.slotIntervalMinutes=[15,30,60].includes(Number(c.bookingSettings.slotIntervalMinutes))?Number(c.bookingSettings.slotIntervalMinutes):30;
    c.bookingSettings.defaultDurationMinutes=Math.min(480,Math.max(15,Number(c.bookingSettings.defaultDurationMinutes)||60));
    c.bookingSettings.bufferMinutes=Math.min(180,Math.max(0,Number(c.bookingSettings.bufferMinutes)||0));
    c.bookingSettings.minNoticeMinutes=Math.min(10080,Math.max(0,Number(c.bookingSettings.minNoticeMinutes)||0));
    c.bookingSettings.maxAdvanceDays=Math.min(365,Math.max(1,Number(c.bookingSettings.maxAdvanceDays)||45));
    data.menu=data.menu.map((p,i)=>({available:true,highlight:false,badges:[],attributes:[],media:[],metadata:{},priceMode:'fixed',sortOrder:i,...p,attributes:Array.isArray(p.attributes)?p.attributes:[],media:Array.isArray(p.media)?p.media:[],metadata:p.metadata&&typeof p.metadata==='object'?p.metadata:{},priceMode:['fixed','from','quote'].includes(p.priceMode)?p.priceMode:(Number(p.price)>0?'fixed':'quote')}));
    return data;
  }

  function applyBusinessTemplate(current,type,{preserveIdentity=true}={}){
    const base=getTemplate(type);const currentNorm=normalizeSnapshot(current||{});
    if(preserveIdentity){
      base.config.businessName=currentNorm.config.businessName||base.config.businessName;
      base.config.logoImage=currentNorm.config.logoImage||'';
      base.config.whatsapp=currentNorm.config.whatsapp||base.config.whatsapp;
    }
    return normalizeSnapshot(base);
  }

  const DEFAULT_DATA=getTemplate('food');

  function getData(){
    let saved=safeParse(localStorage.getItem(STORAGE_KEY));
    if(!saved){
      for(const key of LEGACY_KEYS){
        const legacy=safeParse(localStorage.getItem(key));
        if(legacy&&legacy.config&&Array.isArray(legacy.menu)){saved=normalizeSnapshot(legacy);localStorage.setItem(STORAGE_KEY,JSON.stringify(saved));break;}
      }
    }
    if(!saved||!saved.config||!Array.isArray(saved.menu))return normalizeSnapshot(DEFAULT_DATA);
    return normalizeSnapshot(saved);
  }
  function saveData(data){const clean=normalizeSnapshot(data);localStorage.setItem(STORAGE_KEY,JSON.stringify(clean));return clean;}
  function resetData(type='food'){localStorage.removeItem(STORAGE_KEY);const clean=getTemplate(type);localStorage.setItem(STORAGE_KEY,JSON.stringify(clean));return clean;}
  function exportData(){return JSON.stringify(getData(),null,2)}
  function importData(text){const parsed=safeParse(text);if(!parsed||!parsed.config||!Array.isArray(parsed.menu))throw new Error('Arquivo de configuração inválido.');return saveData(parsed);}

  global.MenuData={VERSION,STORAGE_KEY,TEMPLATE_STORAGE_PREFIX,LEGACY_KEYS,BUSINESS_PROFILES,TEMPLATES,DEFAULT_DATA,getBusinessProfile,getTemplate,getTemplateData,saveTemplateData,resetTemplateData,applyBusinessTemplate,normalizeSnapshot,getData,saveData,resetData,exportData,importData,clone,slugify};
})(typeof window!=='undefined'?window:globalThis);
