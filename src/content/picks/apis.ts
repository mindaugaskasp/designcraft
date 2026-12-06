import type {PickSet} from "../../model/types.ts";
import {MDN} from "../links.ts";

export const apis: PickSet = {
id:"apis",title:"REST or GraphQL",
 blurb:"One endpoint the client shapes, or many endpoints the server shapes. The trade is caching against round trips.",
 mins:7,
 read:[
  {t:"HTTP request methods",src:"MDN",href:MDN+"HTTP/Methods",why:"What each verb promises, including which ones may be retried."},
  {t:"HTTP response status codes",src:"MDN",href:MDN+"HTTP/Status",why:"The list, with what each one tells the caller to do next."},
  {t:"Best practices",src:"GraphQL",href:"https://graphql.org/learn/best-practices/",why:"Caching, pagination and the N+1 problem, from the project itself."}
 ],
 questions:[
  {q:"One mobile screen needs a user, their last five orders, and the items in each. In REST that is three round trips. What does GraphQL change?",
   options:[
    {t:"The screen asks for exactly those fields in one request, so it stops waiting on three calls in sequence.",ok:true,
     why:"Round trips are what the screen feels. The server still does the same work; the phone just waits once."},
    {t:"Nothing a purpose-built endpoint could not also do.",
     why:"That is the real comparison: one endpoint per screen that you write and maintain, against a query the client writes itself."},
    {t:"Each call gets faster, because less data crosses the wire.",
     why:"Smaller responses help a little. The three waits in a row are what the screen feels."}]},

  {q:"What does REST get from HTTP that a single GraphQL endpoint has to rebuild?",
   options:[
    {t:"Caching. A GET with a URL can be held by the browser, a CDN and a proxy. A POST to /graphql cannot.",ok:true,
     why:"This is the cost teams meet last and feel most: the free layer of caches in front of the API stops working."},
    {t:"Authentication, since bearer tokens are a REST convention.",
     why:"Headers work the same either way."},
    {t:"Status codes.",
     why:"GraphQL can return them. It usually answers 200 with an errors list, which is a convention rather than a limit."}]},

  {q:"POST /orders/123/cancel. What is the objection, and does it matter?",
   options:[
    {t:"It is a verb in the path. It matters once the cancellation itself has a reason, a time and a person attached.",ok:true,
     why:"At that point it was a resource all along, and POST /orders/123/cancellations says so."},
    {t:"It should be DELETE /orders/123.",
     why:"That says the order is gone. A cancelled order is still read, reported on and refunded."},
    {t:"No objection. The path is only a string.",
     why:"It is, and the naming is a guess about what you will need later. Sometimes the guess is fine."}]},

  {q:"A request is well formed but clashes with the current state of the thing it names. Which status?",
   options:[
    {t:"409 Conflict. 422 is for a body that is understood but invalid.",ok:true,
     why:"The pair tells the caller whether retrying unchanged could ever work. 409 says the state has to change first."},
    {t:"400 Bad Request covers both cases.",
     why:"It does, and then the caller has to parse your message to learn whether a retry is pointless."},
    {t:"500, since the server could not complete the request.",
     why:"500 says the fault is yours and invites a retry. This one is the caller's."}]},

  {q:"A GraphQL query asks for 50 users and the orders of each. What happens underneath?",
   options:[
    {t:"The orders resolver runs once per user, so one query becomes 51 database calls unless you batch them.",ok:true,
     why:"The N+1 problem arrives by default here. A per-request batching layer is the usual answer."},
    {t:"The response grows too large for one request.",
     why:"Size is rarely the limit. The round trips to the database are."},
    {t:"The query planner folds it into one join.",
     why:"There is no planner. Resolvers run as written."}]},

  {q:"Which fact about the callers argues hardest for GraphQL?",
   options:[
    {t:"There are many of them, you do not control when they ship, and each wants a different shape.",ok:true,
     why:"That is the case it was built for. One endpoint stops you cutting a new API version for every client."},
    {t:"They are mobile, so bandwidth matters.",
     why:"Trimmed responses help. A purpose-built endpoint trims them too."},
    {t:"They are all internal, so the schema can change freely.",
     why:"Internal callers are the case where a handful of endpoints stays easy."}]},

  {q:"When does REST stay the better pick for something new?",
   options:[
    {t:"When the callers are few and known, the responses cache well, and nobody is asking for per-screen shapes.",ok:true,
     why:"Those three together describe most internal APIs, and they are exactly what GraphQL trades away."},
    {t:"When the team has not used GraphQL before.",
     why:"A reason to be careful. It is not a property of the problem."},
    {t:"When the API is public.",
     why:"Several large public APIs are GraphQL. What decides it is whether callers need shapes you cannot predict."}]}
 ],
};
