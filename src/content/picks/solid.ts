import type {PickSet} from "../../model/types.ts";

const FOWLER = "https://martinfowler.com/";
const SOLID = "https://web.archive.org/web/20150906155800/http://www.objectmentor.com/resources/articles/";

export const solid: PickSet = {
id:"solid",title:"What is wrong with this class",
 blurb:"Six pieces of code that work. Each one is going to be expensive to change, and the reason has a name.",
 mins:11,
 read:[
  {t:"The Single Responsibility Principle",src:"Martin",href:"https://blog.cleancoder.com/uncle-bob/2014/05/08/SingleReponsibilityPrinciple.html",
   why:"Its author correcting the common reading: a reason to change is a person who asks for it, not a task."},
  {t:"Coupling",src:"Wikipedia",href:"https://en.wikipedia.org/wiki/Coupling_(computer_programming)",
   why:"The kinds of coupling, with names. Useful because it treats it as a dial rather than a defect."},
  {t:"Inversion of Control",src:"Fowler",href:FOWLER+"bliki/InversionOfControl.html",
   why:"What depending on an interface actually buys, and when it buys nothing."},
  {t:"Tell Don't Ask",src:"Fowler",href:FOWLER+"bliki/TellDontAsk.html",
   why:"The smell behind most getter chains: the data and the decision are in different places."},
  {t:"The Open-Closed Principle",src:"Martin",href:SOLID+"ocp.pdf",
   why:"The original paper. Worth it for how carefully it is scoped, which is the part usually dropped."}
 ],
 questions:[
  {q:"This class works and has good tests. What is going to make it expensive?",
   code:"class Invoice {\n  total() { ... }\n  applyTax(region) { ... }\n\n  saveToDatabase() {\n    db.query('INSERT INTO invoices ...');\n  }\n\n  toPdf() {\n    return pdfLib.render(this.template());\n  }\n\n  emailToCustomer() {\n    smtp.send(this.customer.email, this.toPdf());\n  }\n}",
   options:[
    {t:"Four different people can ask for a change to it: finance, whoever owns the schema, design, and whoever owns the mail provider.",ok:true,
     why:"That is the single responsibility principle in its useful form. Not “it does four things”, which is a matter of taste, but “four unrelated parties can each force an edit”, which is a matter of fact. Every one of them risks breaking the other three."},
    {t:"It has too many methods, so it should be split up.",
     why:"Method count is not the problem. A class with thirty methods that all serve one caller is fine; this one has four methods and four owners."},
    {t:"The database call should use an ORM rather than raw SQL.",
     why:"That changes how the line is written, not who can make you change it. The same four people are still in the room."},
    {t:"Nothing yet. Split it when a second invoice type appears.",
     why:"The pressure here does not come from a second invoice type. It comes from the mail provider changing, which has nothing to do with invoices."}]},

  {q:"What has gone wrong between these two classes?",
   code:"class OrderService {\n  ship(order) {\n    if (order.customer.address.country === 'US' &&\n        order.customer.plan.tier.name === 'premium' &&\n        order.items.list.length > 0) {\n      courier.book(order.customer.address.postcode);\n    }\n  }\n}",
   options:[
    {t:"OrderService knows the shape of five objects it does not own, so any of them changing a field name breaks shipping.",ok:true,
     why:"Each dot is a dependency. The caller has to know that a customer has a plan, that a plan has a tier, and that a tier has a name. Ask the object for the decision instead: order.customer.isPremium()."},
    {t:"The condition is too long and should be extracted to a named method.",
     why:"That makes it read better and changes nothing about what breaks. The same five shapes are still reached into, just from somewhere else."},
    {t:"Business rules like “US and premium” do not belong in a service at all.",
     why:"Defensible, and a separate argument. Even in exactly the right place, this line would still reach through five objects to find out."},
    {t:"It should check for null at each step.",
     why:"That would stop the crash and keep the coupling. You would then have five null checks that all break on the same rename."}]},

  {q:"The test for this function needs a running mail server and a clock. Why?",
   code:"function expireTrials() {\n  const users = db.query('SELECT * FROM users WHERE trial_ends < NOW()');\n  for (const u of users) {\n    u.status = 'expired';\n    db.save(u);\n    smtp.send(u.email, 'Your trial has ended');\n  }\n}",
   options:[
    {t:"It decides what to do and does it in the same breath, so there is no way to check the decision without performing it.",ok:true,
     why:"Pull the decision out: a function that takes a list and a time and returns who expired. That part is a pure test. The loop that saves and sends is then thin enough to be worth less testing."},
    {t:"It uses global objects rather than taking db and smtp as parameters.",
     why:"Injecting them lets you pass fakes, so the test runs. You are still testing the decision through two fakes rather than directly, and the test breaks when the sending changes."},
    {t:"The query should not use SELECT *.",
     why:"True and unrelated. It would test exactly as badly with the columns named."},
    {t:"Sending email inside a loop will be slow.",
     why:"It will, and that is a performance problem, not the reason the test needs a mail server."}]},

  {q:"Every new payment provider means editing this function. Is that a problem?",
   code:"function fee(payment) {\n  if (payment.provider === 'stripe') return payment.amount * 0.029 + 30;\n  if (payment.provider === 'paypal') return payment.amount * 0.034 + 35;\n  if (payment.provider === 'adyen') return payment.amount * 0.025 + 25;\n  throw new Error('unknown provider');\n}",
   options:[
    {t:"Only if providers are added often. One function listing three rates is easy to read, and the shape is worth keeping until a fourth arrives.",ok:true,
     why:"The open-closed principle is a trade, not a rule. Each provider behind its own class costs you a file and a lookup to find a number. Pay that when the list is really growing, and when the differences grow past one formula."},
    {t:"Yes. A switch on a type is always a missing polymorphism.",
     why:"This is the most repeated advice about this shape and it is too strong. A switch in one place, over a closed list, is often the clearest thing you can write."},
    {t:"Yes, because the rates are hard-coded and should come from configuration.",
     why:"A real objection, and a different one. Rates in config and a switch in code can both be true at once."},
    {t:"No, because the compiler will catch any provider you miss.",
     why:"Not here. The string is not a type, so nothing catches a missing branch until the throw fires in production."}]},

  {q:"Why is this interface no better than calling the class directly?",
   code:"interface UserRepository {\n  findByEmailWithPostgresCursor(sql: string): Promise<Row[]>;\n  beginTransaction(): void;\n  commit(): void;\n}\n\nclass PostgresUserRepository implements UserRepository { ... }",
   options:[
    {t:"It is the Postgres class with the word interface in front: anything else implementing it would have to pretend to be Postgres.",ok:true,
     why:"An interface earns its place when the caller's needs shape it, not the implementation's. findByEmail(email) could be served by a file, a fake, or a second database. Taking SQL as a parameter could not."},
    {t:"There is only one implementation, so the interface is premature.",
     why:"A fair instinct and not the fault here. A one-implementation interface that names what the caller wants is still useful for testing and for reading."},
    {t:"Transactions should not be on a repository.",
     why:"Arguable, and a smaller problem than the method that takes SQL."},
    {t:"It returns Row rather than a domain object.",
     why:"Worth fixing. But a leaky return type is a smaller leak than a parameter that names the database's query language."}]},

  {q:"This passes review every time. What is the cost nobody is naming?",
   code:"function priceFor(user, item, region, coupon, isGift,\n                  applyTax, roundUp, currency, locale) {\n  if (applyTax && region) { ... }\n  if (coupon && !isGift) { ... }\n  if (roundUp) { ... }\n}",
   options:[
    {t:"The flags mean one function is really eight functions, and no caller can tell which one it is getting.",ok:true,
     why:"Each boolean doubles the paths. The caller writes priceFor(u, i, r, c, false, true, false, 'GBP', 'en') and nobody reading it knows what was asked for. Split by what callers actually want."},
    {t:"Nine parameters is above any reasonable limit.",
     why:"Count is the symptom. Nine fields of one order object would be fine; three of these being switches is what hurts."},
    {t:"It should take an options object instead.",
     why:"That fixes the call site's readability and keeps all eight behaviours in one body. Worth doing, and not the main cost."},
    {t:"There is no test coverage for every combination.",
     why:"There never will be: eight paths times the data. That is a consequence of the design, not a gap in the test suite."}]}
 ]
};
