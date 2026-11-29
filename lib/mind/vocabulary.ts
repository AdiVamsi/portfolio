/* Plain-language tables the search relies on. General terms only, nothing tied to one question. */

/* Words that carry no search intent, including interview filler */
export const STOPWORDS = new Set(
  `a about above after again all also am an and any are as at be because been before being best between both
  but by can could cover did do does doing done don down during each else ever every few for from further get
  give go going good got great had has have having he her here hers him his how i if im in into is it its ive
  just know lets like ll me mean more most much my need nice no nor not now of off ok okay on one only or other
  our out over own please re same say see she should show so some something such than that the their them then
  there these they thing things this those through to too under until up us use used using ve very want was we
  well were what when where which while who whom why will with would yes you your yours youre
  adi vamsi sai maddirala
  built build building make made making worked  working works handle handled handling deal dealt
  experience experienced familiar knowledge understand explain describe tell talk walk example examples
  kind type types lot lots way ways able capable strong really actually anything everything
  isnt arent wasnt werent dont doesnt didnt cant couldnt wont wouldnt shouldnt havent hasnt hadnt im ill weve
  whats hows wheres whos thats theres lets
  happen happens happened stop stopped ensure sure approach prevent avoid keep allow choose pick decide
  add added adding run running went gone come came put take took taken see seen look looks find found let makes
  own away another someone somebody anyone anybody everyone ones plus
  implement implemented implementing conduct different common effective various typical certain particular specific
  overall pros cons detail details several sometimes usually often gets goes contains many times kinds
  small big large little long short high low hard easy difficult simple complex willing happy
  interested current currently recent recently latest previous past next last first second part`
    .split(/\s+/)
    .filter(Boolean),
);

/* Words so common in this field that they say little about what is being asked */
export const GENERIC = new Set(
  `ai llm llms genai app apps application applications system systems project projects model models software
  engineer engineers engineering developer development product products tool tools solution solutions platform
  work data code team user users customer customers process best new great number numbers case cases time
  reduce reduced improve improved increase increased help helped important challenge challenges
  strategy strategies technique techniques method methods methodology pattern patterns component components
  factor factors consideration considerations level levels purpose step steps key language languages`
    .split(/\s+/)
    .filter(Boolean),
);

/* Generic words that, alone, mean the visitor wants the overview */
export const BROAD = new Set(
  `ai llm llms genai app apps application applications system systems project projects software engineer engineering
  development product products tool tools solution solutions platform best new great`
    .split(/\s+/)
    .filter(Boolean),
);

/* Landmarks for telling work questions from everyday ones. Compared by meaning, not matched. */
export const EVERYDAY = `food cooking restaurant sport football music song movie book novel weather animal pet
  religion politics president family marriage holiday travel flight shopping clothes health game dance poem
  celebrity country money car`
  .split(/\s+/)
  .filter(Boolean);

export const WORK = `software engineering data customer business career company document profile location permission
  test failure database report team service support skill model question answer city`
  .split(/\s+/)
  .filter(Boolean);

/* Personal matters the search never answers, whatever it finds */
export const PRIVATE_PATTERNS = [
  /\b(visas?|h1b|h-1b|f-?1 student|(opt|cpt) (status|extension)|green card|citizen(ship)?|immigration)\b/,
  /\bsponsor(s|ed|ship|ing)?\b/,
  /\bauthori[sz]ed to work\b|\bwork authori[sz]ation\b|\bright to work\b/,
  /\b(salary|salaries|compensation|wages?|(pay|rate) (range|expectation)s?)\b/,
  /\bhow much (money )?(do|would|did|are) you\b.*\b(earn|make|paid|want|expect)\b/,
  /\b(married|marital|girlfriend|boyfriend|husband|wife|kids|children|pregnant)\b/,
  /\bhow (old|tall) are you\b|\byour (age|religion|race|ethnicity|gender|birthday)\b/,
];

/* Questions about the person rather than any one fact */
export const OVERVIEW_PATTERNS = [
  /^(hi|hello|hey|yo|hola|namaste)\b/,
  /\b(about (you|yourself|adi)|who are you|who is adi|introduce yourself|your story)\b/,
  /\bwhy (should|would) (we|i|they) (hire|pick|choose)\b|\bwhy you\b/,
  /\b(good|great|right|strong) (fit|match|candidate)\b/,
  /\b(strengths?|superpower|stand out|proud(est)?|achievements?|accomplishments?)\b/,
  /\b(best|favou?rite|main|top|coolest|flagship) (work|project|projects|thing)\b/,
  /^(your )?(projects?|portfolio|work|highlights|overview|summary)$/,
  /^((what('?s| is)|tell me about|describe|walk me through) )?(your )?(work |professional )?(experience|background|career)\W*$/,
  /^what (have|did) you (built|build|made|make|done|do)( so far)?\W*$/,
];

/* Named technologies must appear on the site word for word. Similar-sounding is not evidence. */
export const TECHNOLOGIES = `python java javascript typescript golang rust scala kotlin swift ruby perl php cplusplus
  csharp dotnet haskell elixir erlang clojure matlab julia cobol fortran solidity apex dart objectivec lua bash
  powershell groovy vba abap
  react angular vue svelte nextjs nodejs express django flask fastapi spring springboot rails laravel hibernate
  flutter ionic xamarin ios android jquery bootstrap tailwind redux graphql grpc websocket websockets
  kafka rabbitmq activemq spark hadoop hive flink airflow dbt snowflake databricks redshift bigquery tableau
  powerbi looker qlik informatica talend ssis alteryx
  postgresql postgres mysql mariadb sqlite mongodb cassandra dynamodb redis elasticsearch opensearch neo4j
  oracle db2 couchbase supabase firebase prisma cosmosdb sqlserver
  aws azure gcp ec2 ecs aks lambda sagemaker bedrock vertex heroku vercel netlify cloudflare
  docker kubernetes terraform ansible puppet chef jenkins gitlab github circleci helm istio prometheus grafana
  datadog splunk newrelic sentry kibana nagios opentelemetry
  openai claude gemini anthropic llama mistral cohere ollama huggingface langchain langgraph llamaindex crewai
  autogen haystack dspy chromadb pinecone weaviate milvus qdrant faiss pgvector streamlit gradio
  pytorch tensorflow keras jax sklearn scikit xgboost lightgbm spacy nltk opencv pandas numpy mlflow kubeflow
  wandb whisper
  salesforce sap servicenow workday hubspot shopify magento wordpress drupal sharepoint dynamics
  photoshop illustrator figma sketch blender unity unreal autocad solidworks excel jira confluence selenium
  cypress playwright junit pytest postman whatsapp twilio stripe mapbox jwt oauth linux windows macos hardware
  fpga verilog arduino blockchain ethereum mcp
  frontend html css ui ux mobile embedded robotics`
  .split(/\s+/)
  .filter(Boolean);

/* Other spellings of the same technology */
export const TECH_ALIASES: Record<string, string> = {
  k8s: 'kubernetes',
  postgres: 'postgresql',
  mongo: 'mongodb',
  gpt: 'openai',
  chatgpt: 'openai',
  chroma: 'chromadb',
  node: 'nodejs',
  js: 'javascript',
  ts: 'typescript',
  tf: 'tensorflow',
  websocket: 'websockets',
  elastic: 'elasticsearch',
};

/* Phrases that mean one word */
export const TECH_PHRASES: Array<[RegExp, string]> = [
  [/\btim(e|es|ed|ing) out\b/g, 'timeout'],
  [/\breact native\b/g, 'reactnative'],
  [/\bruby on rails\b/g, 'ruby'],
  [/\bpower bi\b/g, 'powerbi'],
  [/\bspring boot\b/g, 'springboot'],
  [/\bcosmos( db)?\b/g, 'cosmosdb'],
  [/\b(ms |microsoft )?sql server\b/g, 'sqlserver'],
  [/\bopen ?telemetry\b/g, 'opentelemetry'],
  [/\bhugging face\b/g, 'huggingface'],
  [/\bgoogle cloud\b/g, 'gcp'],
  [/\bamazon web services\b/g, 'aws'],
  [/\bgithub actions\b/g, 'github'],
  [/\bscikit learn\b|\bscikit-learn\b/g, 'sklearn'],
];

/* How a technology should read when shown back to the visitor */
export const TECH_NAMES: Record<string, string> = {
  reactnative: 'React Native',
  powerbi: 'Power BI',
  springboot: 'Spring Boot',
  huggingface: 'Hugging Face',
  cplusplus: 'C++',
  csharp: 'C#',
  dotnet: '.NET',
  nodejs: 'Node.js',
  nextjs: 'Next.js',
  mongodb: 'MongoDB',
  gcp: 'GCP',
  ios: 'iOS',
  tensorflow: 'TensorFlow',
  graphql: 'GraphQL',
  mysql: 'MySQL',
  dynamodb: 'DynamoDB',
  elasticsearch: 'Elasticsearch',
  bigquery: 'BigQuery',
  llamaindex: 'LlamaIndex',
  crewai: 'CrewAI',
  sagemaker: 'SageMaker',
  sap: 'SAP',
  cosmosdb: 'Cosmos DB',
  sqlserver: 'SQL Server',
  opentelemetry: 'OpenTelemetry',
  fpga: 'FPGA',
};

/* Ways people in this field say the same thing. Phrases first, then single words. */
export const CONCEPTS: Array<[string, string]> = [
  ['human in the loop', 'human review escalation approval agent'],
  ['where did you work', 'employer job career'],
  ['where do you work', 'employer job career'],
  ['where have you work', 'employer job career'],
  ['who did you work for', 'employer job career'],
  ['hand off', 'escalation agent routed human'],
  ['handoff', 'escalation agent routed human'],
  ['hand over', 'escalation agent routed human'],
  ['escalate', 'escalation'],
  ['made up', 'grounded cited refuse guessing'],
  ['making things up', 'grounded cited refuse guessing'],
  ['hallucinate', 'grounded cited refuse refusing guessing sources'],
  ['hallucination', 'grounded cited refuse refusing guessing sources'],
  ['trustworthy', 'grounded cited verify sources'],
  ['root cause', 'cause hypotheses postmortem'],
  ['oncall', 'oncall incident'],
  ['natural language', 'text'],
  ['access control', 'permissions auth isolation'],
  ['big query', 'bigquery'],
  ['rag', 'retrieval grounded'],
  ['llm', 'llm ai'],
  ['genai', 'ai llm generative'],
  ['nlp', 'nlp text'],
  ['ml', 'machine learning'],
  ['hitl', 'human review escalation'],
  ['eval', 'evaluation evaluated'],
  ['benchmark', 'evaluation accuracy'],
  ['measure', 'evaluation evaluated accuracy measure'],
  ['test', 'regression tests evaluation checks'],
  ['qa', 'regression tests checks'],
  ['quality', 'evaluation accuracy quality'],
  ['bug', 'failure failures error errors'],
  ['crash', 'failure incident error'],
  ['outage', 'incident failure oncall'],
  ['downtime', 'incident failure'],
  ['sre', 'oncall incident'],
  ['production', 'production incident'],
  ['year', 'years'],
  ['p95', '95th percentile latency'],
  ['p99', 'percentile latency'],
  ['sla', 'percentile latency'],
  ['sale', 'lead leads crm'],
  ['shop', 'businesses retail'],
  ['internal tool', 'engineers oncall assistant'],
  ['own machine', 'local'],
  ['laptop', 'local'],
  ['prem', 'local'],
  ['unsure', 'refuse confidence escalation'],
  ['uncertain', 'refuse confidence escalation'],
  ['conversation', 'conversations tickets'],
  ['seniority', 'years'],
  ['debug', 'trace failure logs incident'],
  ['troubleshoot', 'trace failure logs incident'],
  ['observability', 'logs telemetry trace monitoring metrics'],
  ['monitoring', 'logs telemetry monitoring metrics'],
  ['tracing', 'trace correlation logs'],
  ['logging', 'logs structured'],
  ['performance', 'latency response percentile load'],
  ['optimization', 'latency response percentile'],
  ['optimize', 'latency response percentile'],
  ['speed', 'latency response percentile faster'],
  ['fast', 'latency response percentile faster'],
  ['faster', 'latency response percentile'],
  ['slow', 'latency batching caching'],
  ['scale', 'load distributed'],
  ['scalability', 'load distributed'],
  ['parallel', 'concurrently concurrent'],
  ['async', 'concurrently concurrent'],
  ['cache', 'caching'],
  ['reliability', 'retries timeout regression failures'],
  ['flaky', 'intermittent'],
  ['security', 'permissions tenant isolation auth read only'],
  ['secure', 'permissions tenant isolation auth'],
  ['safe', 'validated restricted read only'],
  ['safety', 'guardrails validated restricted escalation'],
  ['privacy', 'permissions tenant isolation'],
  ['leak', 'permissions tenant isolation'],
  ['leakage', 'permissions tenant isolation'],
  ['authentication', 'auth jwt permissions'],
  ['authorization', 'auth permissions'],
  ['source', 'sources evidence documents'],
  ['document', 'documents articles evidence'],
  ['destructive', 'restricted read only'],
  ['delete', 'restricted read only'],
  ['deleting', 'restricted read only'],
  ['disagree', 'conflicting'],
  ['contradict', 'conflicting'],
  ['contradictory', 'conflicting'],
  ['inconsistent', 'conflicting'],
  ['citation', 'citation cited sources'],
  ['cite', 'citation cited sources'],
  ['reference', 'sources cited'],
  ['attribution', 'sources citation'],
  ['chatbot', 'assistant copilot support'],
  ['bot', 'assistant copilot'],
  ['agentic', 'agents agent multi'],
  ['autonomous', 'agents self improving'],
  ['database', 'sql postgresql database'],
  ['db', 'sql postgresql database'],
  ['sql', 'sql postgresql queries'],
  ['query', 'queries sql'],
  ['cicd', 'cicd ci release'],
  ['deploy', 'deployment release'],
  ['devops', 'deployment docker kubernetes cicd'],
  ['cloud', 'aws deployment'],
  ['api', 'api apis rest endpoints'],
  ['backend', 'backend endpoints service'],
  ['embedding', 'embeddings vector'],
  ['vector', 'vector embeddings'],
  ['json', 'json structured'],
  ['right', 'accuracy evaluation'],
  ['correct', 'accuracy evaluation'],
  ['accurate', 'accuracy evaluation'],
  ['wrong', 'incorrect failure failures'],
  ['idempotency', 'duplicate requests retries'],
  ['idempotent', 'duplicate requests retries'],
  ['open source', 'github repository'],
  ['repo', 'github repository'],
  ['ecommerce', 'order pickup delivery'],
  ['grocery', 'grocery retail pickup'],
  ['university', 'university degree'],
  ['college', 'university degree'],
  ['study', 'university degree study'],
  ['degree', 'degree university'],
  ['certified', 'certified certification'],
  ['certification', 'certified certification'],
  ['based', 'based location'],
  ['relocation', 'relocate'],
  ['move', 'relocate'],
  ['available', 'available immediately'],
];
