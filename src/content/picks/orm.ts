import type {PickSet} from "../../model/types.ts";

const EAA = "https://martinfowler.com/eaaCatalog/";

export const orm: PickSet = {
id:"orm",title:"ORMs, Active Record and Data Mapper",
 blurb:"An ORM is not there to save you writing SQL. It is there to stop two parts of one request disagreeing about the same row.",
 mins:9,
 read:[
  {t:"Active Record",src:"Fowler",href:EAA+"activeRecord.html",
   why:"The pattern in one page: the object is the row and knows how to save itself."},
  {t:"Data Mapper",src:"Fowler",href:EAA+"dataMapper.html",
   why:"The other one: the object knows nothing about the database and something else moves it."},
  {t:"Unit of Work",src:"Fowler",href:EAA+"unitOfWork.html",
   why:"The part people forget an ORM is doing for them, and miss most when they drop it."},
  {t:"Session basics",src:"SQLAlchemy",href:"https://docs.sqlalchemy.org/en/20/orm/session_basics.html",
   why:"A working mapper's own account of identity map, flush and the transaction boundary."},
  {t:"OrmHate",src:"Fowler",href:"https://martinfowler.com/bliki/OrmHate.html",
   why:"The fair version of the complaint, and which part of it is actually the relational model's fault."}
 ],
 questions:[
  {q:"What is the problem an ORM is built to solve?",
   options:[
    {t:"Rows and objects are different shapes: one row can be loaded twice in one request and become two objects that disagree.",ok:true,
     why:"The identity map and the unit of work are the answer to that. Generating SQL is the visible part; keeping one row as one object is the valuable part."},
    {t:"Writing SQL by hand is slow and error-prone.",
     why:"Some of it is, and a query builder would fix that without any of the rest."},
    {t:"Making the application portable between databases.",
     why:"Sold as a benefit, rarely collected. Teams change database roughly never, and the ORM is not what stops them."}]},

  {q:"Active Record and Data Mapper. What actually differs?",
   options:[
    {t:"Where the persistence lives. In Active Record the object carries it; in Data Mapper a separate class does, and the object does not know a database exists.",ok:true,
     why:"Everything else follows from that: how you test it, whether your domain objects can be constructed freely, and how far the schema's shape reaches into your code."},
    {t:"Active Record maps one class to one table; Data Mapper can map one class across several.",
     why:"Usually true in practice and it is a consequence, not the definition. Nothing stops an Active Record class joining."},
    {t:"Data Mapper is lazy by default and Active Record is eager.",
     why:"Both do both. Loading strategy is a setting, not the pattern."}]},

  {q:"When does Active Record start to hurt?",
   options:[
    {t:"When the domain object grows behaviour that has nothing to do with storage, and you cannot make one in a test without a database.",ok:true,
     why:"The convenience and the coupling are the same property. It is a very good trade for a CRUD application and a bad one for a rich model."},
    {t:"When the table has more than a few dozen columns.",
     why:"Wide tables are awkward in any pattern. Not what decides this."},
    {t:"When you need more than one database connection.",
     why:"Every mature Active Record library handles that."}]},

  {q:"So when is Active Record the right pick?",
   options:[
    {t:"When your objects largely are the rows: a form saves a record, a page lists records, and the shape of the two matches.",ok:true,
     why:"Most applications are this. Data Mapper's indirection is a cost you pay for a model you have not got."},
    {t:"When the team is small, because Data Mapper needs more people.",
     why:"It needs more typing. Team size is not the variable."},
    {t:"When performance matters, because there is one less layer.",
     why:"The layer is not where the time goes. The queries are."}]},

  {q:"A page lists 50 orders and shows each one's customer name. It issues 51 queries. What happened?",
   options:[
    {t:"The customer was loaded lazily, one row at a time, inside the loop over the orders.",ok:true,
     why:"The N+1. It is invisible in the code, which reads like a property access, and it is the single commonest ORM performance bug."},
    {t:"The ORM failed to cache the customers it had already loaded.",
     why:"The identity map does hold them. It helps when the same customer repeats, and fifty orders usually mean fifty customers."},
    {t:"The association was configured as a join rather than a subquery.",
     why:"Either would be one query. The problem is that neither was asked for."}]},

  {q:"Your fix is to eagerly load customers with the orders. What should you be careful of?",
   options:[
    {t:"Making it the default everywhere, so pages that never touch the customer pay for the join anyway.",ok:true,
     why:"Eager loading belongs at the call site that needs it. Set on the mapping, it is an N+1 traded for a slow query on every other page."},
    {t:"The join returning duplicate order rows.",
     why:"For a many-to-one it does not, and for collections the library handles it."},
    {t:"Losing lazy loading elsewhere in the request.",
     why:"Eager loading one association does not disable the others."}]},

  {q:"An object loaded in a request is serialised after the transaction closed, and the serialiser blows up. Why?",
   options:[
    {t:"It touched an association that was never loaded, and there is no longer a session to load it from.",ok:true,
     why:"The detached-object problem. It is the price of lazy loading: the object looks like a plain object and is not one until the session ends."},
    {t:"The object was garbage collected when the session closed.",
     why:"It is a normal object and stays alive. What it lost was the ability to fetch more."},
    {t:"The transaction rolled back, so the loaded data is no longer valid.",
     why:"Committed or not, what you already read is still in memory."}]},

  {q:"A monthly report joins six tables, groups, and uses a window function. Where should it live?",
   options:[
    {t:"In SQL, hand-written, next to the code that calls it. The ORM has nothing to offer a query that returns no entities.",ok:true,
     why:"Every good ORM has a hatch for exactly this. Using it is not a defeat; forcing the report through the mapper is."},
    {t:"In the ORM's query language, so the report is portable with the rest.",
     why:"You will spend the afternoon expressing a window function in an object language and get worse SQL out."},
    {t:"In a materialised view, so the application does not see the complexity.",
     why:"Often a good idea for the cost, and it does not answer where the query is written. It is still SQL."}]},

  {q:"Deleting 400,000 rows through the ORM takes forty minutes. What is it doing?",
   options:[
    {t:"Loading each row into an object and deleting them one at a time, with callbacks, so it can keep its own bookkeeping right.",ok:true,
     why:"The unit of work is the feature. For bulk operations it is pure cost, and every library has a bulk path that skips it and the callbacks with it."},
    {t:"Wrapping each delete in its own transaction.",
     why:"Usually one transaction for the lot, which is its own problem on 400,000 rows."},
    {t:"Rebuilding the indexes after each delete.",
     why:"The database maintains indexes per statement either way."}]},

  {q:"Someone says “the ORM is slow”. What is usually true?",
   options:[
    {t:"The queries it was asked to make are slow, or there are far more of them than anybody intended.",ok:true,
     why:"Mapping a row to an object is microseconds. Fifty-one round trips, or a missing index, is everything else."},
    {t:"The mapping layer's reflection and object construction dominate.",
     why:"Measurable in tight loops over millions of rows, and almost never what the complaint is about."},
    {t:"The generated SQL is worse than hand-written SQL.",
     why:"For simple queries it is usually the same SQL you would write. It is the number of them that differs."}]},

  {q:"When is no ORM the better answer?",
   options:[
    {t:"When the work is mostly set-based: reporting, pipelines, anything where rows go in and out without becoming a domain object on the way.",ok:true,
     why:"Nothing to map means nothing to gain. A thin result-to-struct mapper and real SQL is less code and clearer."},
    {t:"When the team knows SQL well.",
     why:"They will still want the identity map on the day two parts of a request load the same order."},
    {t:"When the application has to be fast.",
     why:"The fast path is a hand-written query, and most libraries let you run one without giving up the rest."}]}
 ],
};
