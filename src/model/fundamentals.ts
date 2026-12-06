import type {Check} from "./types.ts";

/* Graded on every stage, on top of that stage's own checks: the wiring
 * mistakes that are wrong in any system. */
export const FUNDAMENTALS: Check[] = [
  {id:"f-orphan",w:1,label:"Every block is connected to something.",why:"A block with no links is a note, not part of the system.",
    test:function(g){return g.blocks.length>0&&g.orphans().length===0;},
    near:function(g){const o=g.orphans();return o.length?o.length+" block"+(o.length>1?"s are":" is")+" floating with no links.":"";}},
  {id:"f-clientdb",w:1,label:"No client reaches the database or the cache directly.",
    why:"Clients talk to services. Services talk to data. Object storage with a signed URL is the exception, and it is deliberate.",
    test:function(g){return !g.edge("client","db")&&!g.edge("client","replica")&&
      !g.edge("client","standby")&&!g.edge("client","cache");}},
  {id:"f-replwrite",w:2,label:"No writes go to a follower.",
    why:"A follower only follows. Writing to it loses the data without an error.",
    test:function(g){
      return !g.edges.some(function(e){
        const t=g.type(e.to);
        return (t==="replica"||t==="standby")&&(e.label==="writes"||e.label==="invalidate");});},
    near:function(g){
      const e=g.edges.filter(function(x){
        const t=g.type(x.to);return (t==="replica"||t==="standby")&&x.label==="writes";})[0];
      return e?"One link writes into the follower. Writes go to the primary.":"";}},
  {id:"f-reploop",w:2,label:"Replication runs one way, primary to follower.",
    why:"Two replication arrows between the same pair is a loop, not a design.",
    test:function(g){return !(g.edge("db","replica")&&g.edge("replica","db"))&&
      !(g.edge("db","standby")&&g.edge("standby","db"));}},
  {id:"f-cachesink",w:1,label:"The cache does not write to the database.",
    why:"The cache is filled from the database. Data flows the other way.",
    test:function(g){return !g.edge("cache","db")&&!g.edge("cache","replica")&&!g.edge("cache","standby");}}
];
