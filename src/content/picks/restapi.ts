import type {PickSet} from "../../model/types.ts";
import {MSB} from "../links.ts";

const HAL = "https://datatracker.ietf.org/doc/html/draft-kelly-json-hal";
const RMM = "https://martinfowler.com/articles/richardsonMaturityModel.html";

export const restapi: PickSet = {
id:"restapi",title:"What a good REST API looks like",
 blurb:"Links in the payload, pages in the list, and the question nobody asks: does this endpoint have to be REST at all?",
 mins:9,
 read:[
  {t:"HTTP Semantics (RFC 9110)",src:"IETF",href:"https://www.rfc-editor.org/rfc/rfc9110.html",
   why:"The actual rules. What safe and idempotent mean, and which status code means what."},
  {t:"JSON Hypertext Application Language",src:"Kelly",href:HAL,
   why:"HAL in full: _links, _embedded, and how short the spec really is."},
  {t:"Richardson Maturity Model",src:"Fowler",href:RMM,
   why:"The four levels, and why most working APIs stop at level two on purpose."},
  {t:"API design best practices",src:"Microsoft",href:MSB+"api-design",
   why:"Naming, filtering, paging and versioning, with the trade-off written next to each."},
  {t:"Web Linking (RFC 8288)",src:"IETF",href:"https://www.rfc-editor.org/rfc/rfc8288.html",
   why:"The Link header: hypermedia without changing the body format."},
  {t:"Pagination",src:"Stripe",href:"https://docs.stripe.com/api/pagination",
   why:"A cursor API in production, including what they refuse to offer."}
 ],
 questions:[
  {q:"HAL adds a _links object to every response. What do you get for it?",
   options:[
    {t:"The caller follows a URL you gave it instead of building one from a rule you wrote in a document.",ok:true,
     why:"That is the whole trade. You can move a resource without a client release, because no client hardcoded its address."},
    {t:"Smaller responses, because ids are replaced by links.",
     why:"Responses get bigger. Every link is a string you did not send before."},
    {t:"A schema, so clients know which fields exist.",
     why:"HAL says nothing about your fields. It is about addresses, not shapes."}]},

  {q:"Your API is HAL from end to end and every client still hardcodes /orders/{id}. What went wrong?",
   options:[
    {t:"Nothing in the format makes a client follow links, and most client code is easier to write without doing so.",ok:true,
     why:"Hypermedia is a contract both sides have to keep. Serving links nobody follows is cost with no benefit."},
    {t:"The links were relative rather than absolute.",
     why:"Either works. The clients were not reading them at all."},
    {t:"HAL needs a media type of application/hal+json to take effect.",
     why:"Worth setting, and it changes nothing about whether a client follows the links."}]},

  {q:"Which of these is the strongest argument for putting HAL in a new internal API?",
   options:[
    {t:"Nothing here. Few callers, one deploy pipeline, and you can change their URLs with them.",ok:true,
     why:"Hypermedia pays off where you cannot deploy the callers. Internally you usually can, so it is paperwork."},
    {t:"It is the only way to express a relation between two resources.",
     why:"An id in the body expresses it. The link only saves the caller building a URL."},
    {t:"It makes the API RESTful, and REST is the standard.",
     why:"Level three is a label, not a result. Pick it when the clients are out of your reach."}]},

  {q:"GET /orders returns every order a customer has. When does pagination stop being optional?",
   options:[
    {t:"As soon as the list is unbounded in the caller's data, not yours. One customer with 40,000 orders is the whole answer.",ok:true,
     why:"The question is not today's average. It is whether anything stops the list growing, and here nothing does."},
    {t:"When the response goes over a megabyte.",
     why:"A number worth watching, but you would be fixing it after a customer found it."},
    {t:"When the database query gets slow enough to notice.",
     why:"The response is usually what falls over first: the serialising, the memory and the client parsing it."}]},

  {q:"GET /countries returns 195 rows and never more. Pagination?",
   options:[
    {t:"Leave it out. The list is bounded by something outside your system, so there is no growth to defend against.",ok:true,
     why:"Paging a fixed small list costs every caller a loop and buys nothing."},
    {t:"Add it anyway, so every list endpoint looks the same.",
     why:"Consistency is worth something, and not worth a page token on a list that cannot grow."},
    {t:"Add it, because you may add regions and cities to the same endpoint later.",
     why:"If that happens it is a different resource, with its own decision."}]},

  {q:"Offset paging is one line of SQL. Why do large APIs use cursors instead?",
   options:[
    {t:"Rows inserted while the caller pages make offsets skip and repeat items, and deep offsets get slower the further in you go.",ok:true,
     why:"Both problems come from counting from the start of a moving list. A cursor points at a row, so neither happens."},
    {t:"Cursors let the caller jump to page 400 directly.",
     why:"The opposite. Offsets can jump; cursors only go forward from where you are."},
    {t:"Offsets leak how many rows exist.",
     why:"A total count leaks that, and plenty of cursor APIs still return one."}]},

  {q:"You need an endpoint that accepts a video for transcoding. It takes nine minutes. Does it have to be REST?",
   options:[
    {t:"Accept the work, answer 202 with a job resource the caller can poll, and it is REST without pretending the work finished.",ok:true,
     why:"The job is the resource. POST /transcodes returns one, GET /transcodes/{id} reads its state. No part of that is a stretch."},
    {t:"No. Submitting work is a message, so put it on a queue and give callers a client library.",
     why:"Reasonable for your own services. For outside callers an HTTP endpoint is the only thing everyone can already use."},
    {t:"Yes, and it should hold the connection until the transcode is done so the caller gets the result.",
     why:"Nine minutes on an open HTTP connection meets a proxy timeout, a mobile network change, or both."}]},

  {q:"When is a job-queueing endpoint genuinely better off not being HTTP at all?",
   options:[
    {t:"When the callers are your own services, inside your network, and you want back pressure and retries handled for you.",ok:true,
     why:"A broker gives you buffering, redelivery and a dead-letter path. An HTTP endpoint makes each caller build those."},
    {t:"When the volume is high. HTTP cannot carry tens of thousands of messages a second.",
     why:"It can. What it does not carry is the buffer when the consumer is slower than the producer."},
    {t:"When the payload is binary.",
     why:"HTTP moves binary all day. The format is not the deciding factor."}]},

  {q:"Why did REST win over SOAP for public APIs?",
   options:[
    {t:"You can call it with a URL and a browser, and the whole web of caches, proxies and logs already understands it.",ok:true,
     why:"SOAP tunnels everything through POST to one endpoint, so none of that infrastructure can help. REST is cheaper to adopt on day one."},
    {t:"SOAP is slower, because XML parses more slowly than JSON.",
     why:"A small difference, and not what kept people away. The toolchain was."},
    {t:"SOAP has no way to describe errors.",
     why:"It has faults, and they are more structured than most REST error bodies."}]},

  {q:"When would you still reach for SOAP, or something like it, today?",
   options:[
    {t:"When you are the one joining somebody else's world: banking, insurance, health, government, where the WSDL and the signed envelope are the contract.",ok:true,
     why:"The honest answer is usually that the other side already runs it. The signing and the generated client are what you get in exchange."},
    {t:"When you need transactions across several services.",
     why:"WS-AtomicTransaction exists and almost nobody runs it. Distributed transactions failed on their own merits."},
    {t:"When the payload is complex enough that JSON gets unwieldy.",
     why:"Nesting is fine in both. Schema and tooling are the real difference."}]},

  {q:"A caller sends the same POST /payments twice because the first answer was lost. What makes that safe?",
   options:[
    {t:"The caller sends a key it chose, and you store it with the payment, so the second request returns the first result.",ok:true,
     why:"POST is not idempotent by itself. The key is what you add to make a retry harmless."},
    {t:"Use PUT instead. PUT is idempotent.",
     why:"PUT is idempotent when the caller names the resource. If you are generating the payment id, PUT does not fit."},
    {t:"Return 409 on the second one so the caller knows it already happened.",
     why:"The caller cannot tell a duplicate from a real clash, and the retry was not their mistake."}]}
 ],
};
