import type {PickSet} from "../../model/types.ts";

const FOWLER = "https://martinfowler.com/";

export const dry: PickSet = {
id:"dry",title:"Repeat yourself, or do not",
 blurb:"Two pieces of code look the same. Sometimes that is one idea written twice, and sometimes it is two ideas that happen to rhyme.",
 mins:10,
 read:[
  {t:"Beck Design Rules",src:"Fowler",href:FOWLER+"bliki/BeckDesignRules.html",
   why:"Where “no duplication” sits in the order: after the tests pass and after it reveals intention."},
  {t:"The Rule of Three",src:"Wikipedia",href:"https://en.wikipedia.org/wiki/Rule_of_three_(computer_programming)",
   why:"Two is a coincidence, three is a pattern. It settles most of these arguments, and names who said it."},
  {t:"The Wrong Abstraction",src:"Metz",href:"https://sandimetz.com/blog/2016/1/20/the-wrong-abstraction",
   why:"What happens after you merge two things that were not the same, written by somebody who has watched it."},
  {t:"AHA Programming",src:"Dodds",href:"https://kentcdodds.com/blog/aha-programming",
   why:"Avoid Hasty Abstractions: prefer duplication to the wrong parameter."},
  {t:"Shotgun Surgery",src:"Refactoring",href:"https://refactoring.guru/smells/shotgun-surgery",
   why:"The cost of the other extreme, when one change means eleven files."}
 ],
 questions:[
  {q:"The same six lines appear in four controllers. Worth extracting?",
   code:"// in four places, identical:\nconst token = req.headers.authorization?.split(' ')[1];\nif (!token) return res.status(401).end();\nconst claims = verify(token, SECRET);\nif (claims.exp < Date.now() / 1000) return res.status(401).end();\nreq.user = await users.find(claims.sub);\nif (!req.user) return res.status(401).end();",
   options:[
    {t:"Yes. This is one rule — how a request is authenticated — written four times, and all four have to change together.",ok:true,
     why:"The test is not that the lines match. It is whether a change to one is always a change to the others. Rotate the secret or add a claim and you need all four, so it is one thing."},
    {t:"No. Four copies are easy to read, and extracting hides the auth behind a call.",
     why:"That argument does win sometimes. Not for the rule that decides whether a request is allowed to proceed, where one copy left unchanged is a security hole."},
    {t:"Only after the rule of three, which this passes at four.",
     why:"The rule of three is about whether a shape has emerged. It had emerged here at two: this was always one rule, not three similar ones."},
    {t:"Yes, by copying it into a base class the controllers extend.",
     why:"Right to extract, wrong tool. Inheritance for sharing a helper couples the four controllers to each other for no reason."}]},

  {q:"Two functions, same body. Should they be one?",
   code:"function formatInvoiceTotal(cents) {\n  return '£' + (cents / 100).toFixed(2);\n}\n\nfunction formatCartTotal(cents) {\n  return '£' + (cents / 100).toFixed(2);\n}",
   options:[
    {t:"Not yet. They are the same today by coincidence, and invoices and carts are changed by different people for different reasons.",ok:true,
     why:"Merge them and the day finance wants invoices in the customer's currency, you add a flag to a function the cart also calls. Two identical lines are cheaper than the wrong shared function."},
    {t:"Yes. Identical bodies are the definition of duplication.",
     why:"Identical bodies are the appearance of it. The question is whether they change together, and nothing here says they do."},
    {t:"Yes, and call it formatMoney, since that is what both are doing.",
     why:"This is the tempting answer, and it is often right. It is right here only if there is one idea of money formatting in this product — which is a claim about the business, not about the code."},
    {t:"Not yet, because there are only two. Wait for a third.",
     why:"Close, and for the wrong reason. If a third identical one appeared for the same reason, it would still be three coincidences."}]},

  {q:"A field was added to the order form. What does this code tell you?",
   code:"// to add one field, you edit:\n//   OrderForm.tsx          add the input\n//   orderSchema.ts         add the validation\n//   Order.ts               add the property\n//   orderMapper.ts         add the column mapping\n//   migrations/0042.sql    add the column\n//   OrderDTO.ts            add the field\n//   orderFixtures.ts       add it to six fixtures",
   options:[
    {t:"One idea is spread across seven files, so the cost of a change scales with the layers rather than with the change.",ok:true,
     why:"Shotgun surgery: the opposite failure to duplication, and usually the result of fixing duplication by layer rather than by feature. Each file is tidy; the seam between them is the problem."},
    {t:"Nothing. That is simply what a layered application costs.",
     why:"It is what this layering costs. That is a price to notice, not one to accept silently — especially when a layer exists only to copy fields into the next one."},
    {t:"The DTO and the domain object are duplication and should be merged.",
     why:"Often the right first cut, and worth asking what the DTO earns. It removes one file of the seven."},
    {t:"Fixtures should be generated, not written out.",
     why:"That removes the dullest of the seven and leaves the shape intact."}]},

  {q:"The shared function has grown this signature. What happened?",
   code:"// six months ago: renderRow(item)\nfunction renderRow(item, isAdmin, compact, showPrice,\n                   highlightNew, forExport, locale) {\n  if (forExport) { /* nothing like the others */ }\n  if (isAdmin && !compact) { ... }\n  ...\n}",
   options:[
    {t:"Things that were not the same got merged, and every difference since has come back as a parameter.",ok:true,
     why:"The wrong abstraction. Each caller added the flag it needed rather than reopen the decision. The way out is to inline it back into the callers and look again at what is really shared."},
    {t:"It needs splitting into smaller functions.",
     why:"You would get smaller functions with the same flags threaded through them. The flags are the problem, not the length."},
    {t:"The parameters should be an options object.",
     why:"Tidier call sites, same seven behaviours in one body, same reason to edit it for any of seven callers."},
    {t:"This is normal growth and the cost of sharing code.",
     why:"It is common, which is not the same as necessary. The forExport branch doing nothing like the others is the tell that this was never one function."}]},

  {q:"The rule appears in two places, in two languages. Duplication?",
   code:"// browser\nif (password.length < 12) show('Too short');\n\n// server\nif (len(password) < 12:\n    raise ValidationError('Too short')",
   options:[
    {t:"Yes, and you keep both: one is a courtesy to the user and the other is the one that counts.",ok:true,
     why:"Real duplication that you accept on purpose, because removing it means trusting the browser. What you can share is the number, not the check."},
    {t:"No. Different languages cannot be duplication.",
     why:"The idea is duplicated whatever it is written in, and the two will drift when the limit changes to 14."},
    {t:"Yes, and the browser check should be dropped so there is one.",
     why:"One rule, and the user now waits for a round trip to be told their password is short."},
    {t:"Yes, and both should call a shared service so the rule lives once.",
     why:"A network call to check a length. The cure costs more than the disease, and the server still has to check anyway."}]},

  {q:"Where should the number 12 live, given both checks stay?",
   options:[
    {t:"In one place both can read at build time, so the two checks cannot disagree without somebody noticing.",ok:true,
     why:"A shared constants file, a generated config, or a value in the API's schema. You are not removing the duplicate check; you are making the duplicated part be the part that cannot drift."},
    {t:"Written in both, with a comment in each pointing at the other.",
     why:"A comment is not a constraint. It is right until the day somebody edits one and reads neither."},
    {t:"In the database, so it can change without a deploy.",
     why:"Now the browser needs a request before it can validate, and you have built a config service to avoid a constant."},
    {t:"Only on the server, with the browser asking for the rules on load.",
     why:"Works, and is what large forms end up doing. For one number it is a lot of machinery, and the browser still has a copy, in memory."}]}
 ]
};
