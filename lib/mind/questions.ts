/*
 * Questions each fact answers, in the words visitors use. Searched, never shown.
 * Matching a question to a question is far more reliable than matching it to a statement.
 */
const table: Record<string, string> = {
  summary: `how many years of experience do you have | how long is your career so far | what is your background |
    what is your specialty | describe yourself in one sentence`,

  'role-heb-summary': `what did you do in your last job | what do you do at h-e-b | tell me about your most recent role |
    where did you work most recently | who was your last employer | which company do you work for |
    what assistant did you build for pickup and delivery | how did you use ai in retail`,
  'role-heb-0': `how much time did the assistant save | did your project have measurable business impact |
    how did you speed up order lookups | what results did the pilot show | help support agents find order status faster |
    did you run a pilot with real users`,
  'role-heb-1': `how did you connect a language model to internal apis | how does the assistant get live order data |
    do you use tool calling with real systems | can the assistant change an order |
    how do you combine live data with documents | integrating llms with existing backend services`,
  'role-heb-2': `how did you measure retrieval quality | what is the accuracy of your retrieval |
    how do you know a change to search actually helped | how did you improve rag accuracy |
    how do you build an evaluation dataset | how do you keep outdated policies out of answers |
    what metrics do you track for rag | did you use reranking or metadata filters`,
  'role-heb-3': `when do you hand off to a human | which cases go to a person | how do you handle risky requests |
    what happens with refunds that need approval | how do you deal with out of stock items |
    how many escalation scenarios did you test | how do you limit what the assistant can decide`,
  'role-heb-4': `how did you make the assistant faster | how do you reduce llm latency | do you cache responses |
    how did you run calls in parallel | how do you load test an ai application | response time improvements |
    how does it perform with many users at once`,
  'role-heb-5': `how do you learn from failures in production | what do you do with bad answers |
    how do you stop old bugs coming back | how do you test prompt changes | how do you work with support leads |
    how do you catch a bad answer before customers see it | what do you do when the ai gets it wrong`,
  'role-heb-toolkit-0': 'what technologies did you use at h-e-b | which llm tools did you use in your last job',
  'role-heb-toolkit-1': 'how did you keep the assistant safe at h-e-b | safety and evaluation tools',
  'role-heb-toolkit-2': 'what backend and cloud tools did you use at h-e-b | infrastructure in your last job',

  'role-microsoft-summary': `what did you do at microsoft | have you worked at a large tech company |
    tell me about your previous job | have you worked on distributed systems | what was your first job |
    do you have backend experience at scale`,
  'role-microsoft-0': `how do you design apis other teams depend on | how do you validate inputs |
    how do you avoid breaking downstream services | how do you keep an api compatible | rest endpoint development`,
  'role-microsoft-1': `how did you improve api latency | how do you fix a slow endpoint |
    how do you optimize database access | what is the biggest speedup you achieved |
    how do you find performance bottlenecks | reduce unnecessary service calls`,
  'role-microsoft-2': `how do you debug a request that goes through several services |
    how do you trace errors in microservices | how do engineers find where a request failed |
    structured logging experience | how do you add observability`,
  'role-microsoft-3': `have you automated testing | how do you speed up releases | what did you automate with python |
    how did you reduce manual qa | how do you verify a release | continuous integration experience`,
  'role-microsoft-4': `how do you handle timeouts | how do you deal with flaky services |
    what do you do about transient errors | how do you make a service more reliable |
    how do you prevent duplicate requests | how do you handle partial failures | retry strategy`,
  'role-microsoft-toolkit-0': 'what technologies did you use at microsoft',
  'role-microsoft-toolkit-1': 'what reliability tools did you use at microsoft',
  'role-microsoft-toolkit-2': 'which databases and cloud services did you use at microsoft | azure experience',

  'customer-support-copilot-about': `what is the customer support copilot | have you built a support chatbot |
    is there a project about help desk software | how would you help a support team |
    do you have a project with a knowledge base | answer questions about a customer account`,
  'customer-support-copilot-0': `what data does the copilot use | does it use release notes and help articles`,
  'customer-support-copilot-1': `have you built hybrid search | how do you combine keyword and semantic search |
    how do you show where an answer came from | how do you choose which passages to use |
    how do you ground answers in sources | do answers include citations`,
  'customer-support-copilot-2': `how do you keep customer data separate |
    can one customer see another customer's information | what if two sources disagree |
    what happens when documents contradict each other | how do you handle permissions in rag |
    how do you prevent data leaks | what do you do when the evidence is unclear | how do you secure retrieval`,
  'customer-support-copilot-3': `how do you evaluate a rag system | do you check citation accuracy |
    how do you test retrieval recall | how do you evaluate answer quality`,

  'incident-triage-assistant-about': `have you built tools for engineers |
    how would you help an engineer who gets paged at night | what is the incident triage assistant |
    can ai help with outages | have you built an sre or devops assistant | do you have a project using tool calling |
    how do you investigate production incidents`,
  'incident-triage-assistant-0': `can your system tell which deployment caused a problem |
    how do you connect deployments to errors | correlating logs and metrics`,
  'incident-triage-assistant-1': `how do you explain the likely root cause | how do you show evidence for a conclusion |
    does it build a timeline of events | how do engineers verify the suggestions`,
  'incident-triage-assistant-2': `how did you test the incident assistant |
    how do you check its guesses after an incident | did you use past incidents to evaluate it |
    how do you compare against the real cause`,
  'incident-triage-assistant-3': `what happens when monitoring data is missing | does it admit when it does not know |
    how does it handle several possible causes | what if the telemetry is incomplete`,

  'product-analytics-assistant-about': `how do non technical people get answers from data | have you built text to sql |
    can you build a natural language analytics tool | have you built something for product managers |
    ask questions about a database in plain english | user retention analysis`,
  'product-analytics-assistant-0': `how do you make sure metrics are defined consistently |
    how does the model know the database schema | how do you ground sql generation`,
  'product-analytics-assistant-1': `can users see the query behind an answer | how do you make ai results transparent |
    how do people trust the numbers`,
  'product-analytics-assistant-2': `is the database protected from writes | how do you stop it from deleting data |
    how do you run generated sql safely | how do you prevent dangerous queries | what access does the assistant have`,
  'product-analytics-assistant-3': `how do you catch wrong sql | how do you avoid incorrect numbers in reports |
    how do you validate results against experts | how accurate is the generated sql`,

  'indian-sme-engine-about': `have you built a crm | do you have anything for small businesses |
    have you built a product for shops gyms clinics or salons | what full product have you built yourself |
    lead management software`,
  'indian-sme-engine-0': `have you implemented authentication | how do you isolate tenants | live updates with websockets`,
  'indian-sme-engine-1': `have you integrated whatsapp | how are leads captured | have you worked with messaging channels`,
  'indian-sme-engine-2': `how do you classify messages with an llm | how do you get structured output from a model |
    how do you make a model return json | intent detection | how do you configure behavior per customer`,
  'indian-sme-engine-3': `have you built a dashboard | how do operators see updates in real time`,
  'indian-sme-engine-4': `how are leads prioritized or tracked | sales pipeline stages |
    how do you prevent spam submissions | rate limiting public endpoints`,

  'agent-hub-about': `what is your most ambitious agent project | have you built autonomous agents |
    agents that optimize code or costs | how do you reduce llm costs | agents that run overnight`,
  'agent-hub-0': 'how do agents improve themselves | what is a meta agent | optimization loops',
  'agent-hub-1': 'how do you give an agent a clear goal | how do you define tasks for agents',
  'agent-hub-2': 'what kinds of agents have you built | list of agents',
  'agent-hub-3': `how do agents keep track of experiments | how do you undo a bad change made by an agent |
    version control for agents`,
  'agent-hub-4': `which ai providers have you worked with | can you switch between models |
    are you locked into one llm vendor`,

  'insurance-claim-rag-about': `have you worked on insurance | how would you build question answering over policy documents |
    how do you prevent hallucinations | what happens when the answer is not in the documents |
    does your system ever refuse to answer | have you built anything for a regulated industry`,
  'insurance-claim-rag-0': `have you used langgraph | what does your pipeline do when confidence is low |
    how do you structure a multi step llm workflow`,
  'insurance-claim-rag-1': `what does the output look like | do you keep an audit trail | how do you make answers auditable`,
  'insurance-claim-rag-2': `how do you split pdfs | how do you chunk documents | which embedding model do you use |
    how do you ingest documents`,
  'insurance-claim-rag-3': 'do you measure refusals | do you have automated evals | gold question answer pairs',
  'insurance-claim-rag-4': `which web framework do you use for apis | how do you serve an ai service | health check endpoints`,

  'skill-llm-application-development': `which llms have you used | do you know prompt engineering |
    which ai apis do you use | have you run models locally | do you add guardrails`,
  'skill-retrieval-ai-agents': `have you used a vector database | do you have experience with embeddings |
    which agent frameworks do you know | do you have rag experience | multi agent orchestration`,
  'skill-machine-learning-nlp': `do you know machine learning | how comfortable are you with deep learning libraries |
    do you have nlp experience | can you do document or entity extraction | data science skills`,
  'skill-backend-deployment': `which backend tools do you know | have you used containers |
    do you have experience with relational databases | do you have cloud experience | devops skills`,

  'certification-0': 'do you have java credentials | are you oracle certified',
  'certification-1': 'are you aws certified | do you have a cloud certification | any amazon certification',
  'education-0': `what is your highest degree | where did you do your graduate studies | do you have a masters`,
  'education-1': `what was your undergraduate major | do you have a bachelors degree |
    where did you go to college | which university did you attend | computer science background`,

  'contact-reach': `how can i contact you | how can a recruiter get in touch | what is your email |
    do you have linkedin | how do i hire you | can i see your resume | what is your phone number |
    can we schedule an interview`,
  'contact-location': `where do you live | which city are you in | are you willing to relocate |
    would you move for a job | when can you start | are you available now`,
  'contact-code': 'where can i see your code | do you have open source projects | can i look at your repositories',
  'contact-roles': `what roles are you looking for | what positions interest you | what kind of job do you want |
    are you open to new opportunities`,

  'site-search': `how does this search work | how did you build this website | how does this page work offline |
    is this page using ai | what model runs this search`,

  'approach-0': `how do you like to design systems | what is your philosophy on reliability |
    what makes ai software production ready`,
  'approach-1': `how do you approach quality | what is your development process | how do you like to work`,
  'approach-2': 'what do you care about most | do you believe in human review | should ai act alone',
};

export const questionsFor: Record<string, string[]> = Object.fromEntries(
  Object.entries(table).map(([id, text]) => [id, text.split('|').map((item) => item.trim())]),
);
