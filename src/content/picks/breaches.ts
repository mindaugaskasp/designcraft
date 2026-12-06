import type {PickSet} from "../../model/types.ts";

const GH = "https://docs.github.com/en/code-security/secret-scanning/introduction/about-secret-scanning";

export const breaches: PickSet = {
id:"breaches",title:"How systems actually get broken into",
 blurb:"Almost none of it is clever. A convincing email, a key in a repository, and a password reused somewhere else.",
 mins:9,
 read:[
  {t:"OWASP Top Ten",src:"OWASP",href:"https://owasp.org/www-project-top-ten/",
   why:"The ten categories that cover most of what goes wrong in web applications, with what to do about each."},
  {t:"Recognise and report phishing",src:"CISA",href:"https://www.cisa.gov/secure-our-world/recognize-and-report-phishing",
   why:"What the messages look like now, written for people rather than for security teams."},
  {t:"Computer Security Incident Handling Guide",src:"NIST",href:"https://csrc.nist.gov/pubs/sp/800/61/r2/final",
   why:"The order the steps go in when something has already happened. Long, but the first thirty pages pay for themselves."},
  {t:"About secret scanning",src:"GitHub",href:GH,
   why:"What a committed key looks like to a scanner, and how fast one gets found."}
 ],
 questions:[
  {q:"What makes phishing work on people who know what phishing is?",
   options:[
    {t:"It arrives in the middle of something real: a thread you were in, a vendor you do pay, a deadline you do have.",ok:true,
     why:"Context, not credulity. The successful ones are the ones that fit the day the target was already having."},
    {t:"The sending address is forged well enough to be unverifiable.",
     why:"Often the address is plainly wrong, and nobody looked, because the message fitted."},
    {t:"The page it links to is a pixel-perfect copy of the real one.",
     why:"It usually is a copy, and people who would have spotted it still did not look, for the same reason."}]},

  {q:"A finance clerk types the company password into a convincing page. Which control would actually have stopped the login?",
   options:[
    {t:"A hardware key or passkey, because it refuses to sign in to a domain it was not registered for.",ok:true,
     why:"The phishing site cannot get the one thing it needs. This is the single biggest step most teams can take, and it is a settings change."},
    {t:"A longer password with a rotation policy.",
     why:"Length does nothing once the password has been typed into the attacker's form."},
    {t:"A code from an authenticator app.",
     why:"Better than nothing, and the same page asks for it and replays it within the minute."}]},

  {q:"A .env with the production database password was committed to a public repository and deleted twenty minutes later. What is true?",
   options:[
    {t:"Treat the credential as public. Scanners find pushes in seconds, and the commit survives in forks, caches and clones.",ok:true,
     why:"Deleting the file changes the current tree and nothing else. Rotation is the only thing that ends it."},
    {t:"The risk is low if the repository was private for most of that time and the file is gone.",
     why:"Twenty minutes is a long time against an automated scanner, and history is not the current tree."},
    {t:"Rewriting the history with a force push removes it.",
     why:"From your copy. Not from anyone who already pulled, and not from the platform's own caches."}]},

  {q:"Besides a leaked key, which of these turns up most often as the way in?",
   options:[
    {t:"A password reused from a site that was itself breached, on an account with no second factor.",ok:true,
     why:"Credential stuffing is cheap and constant. The breach that cost you happened somewhere else, years ago."},
    {t:"An unpatched flaw in the web framework.",
     why:"It happens, and it is a smaller share than reused credentials and phishing together."},
    {t:"SQL injection in a hand-written query.",
     why:"Still around, mostly in older code. Parameterised queries made it rarer than it was."}]},

  {q:"An admin account on your CRM is sending invoices to customers with changed bank details. What is the first move?",
   options:[
    {t:"Cut the access: revoke that account's sessions and keys, before you start working out how they got in.",ok:true,
     why:"Containment comes before investigation. Every minute spent reading logs first is a minute they are still inside."},
    {t:"Export the logs and work out the entry point, so you do not lock out the wrong person.",
     why:"Evidence matters and it keeps. Access does not: you can restore an account, you cannot unsend an invoice."},
    {t:"Change every user's password and force everyone to sign in again.",
     why:"Worth doing soon. Done first, it warns the attacker while they still hold a valid session token."}]},

  {q:"You reset the compromised password and the attacker is still active an hour later. Why?",
   options:[
    {t:"A password change does not end the sessions, tokens, API keys, app passwords or mail rules created while they were in.",ok:true,
     why:"This is the step most teams miss. The password was the door; everything they made afterwards is a second door."},
    {t:"They have a second compromised account you have not found.",
     why:"Possible, and the usual answer is simpler: the first account's tokens still work."},
    {t:"The change has not propagated to every server yet.",
     why:"Not how session stores work. The old session is valid because nothing invalidated it."}]},

  {q:"The site is clean again. What makes the difference between a fix and a repeat?",
   options:[
    {t:"Rotating every credential that machine could reach, and then working out what it could reach that you did not expect.",ok:true,
     why:"A compromised host is a set of credentials, not a set of files. The second half of that sentence is where the next incident comes from."},
    {t:"Restoring from the last known good backup and patching the flaw you found.",
     why:"Necessary, and it leaves the keys the attacker copied still valid."},
    {t:"Putting a web application firewall in front of it.",
     why:"It buys time against scanners. It does nothing about a valid key someone already holds."}]},

  {q:"A customer asks what data was taken. You have no idea. What does that tell you about the design?",
   options:[
    {t:"There was no record of who read what, so the honest answer has to assume everything that account could reach.",ok:true,
     why:"Access logging is the thing nobody adds until the day they need it, and it cannot be added retroactively."},
    {t:"The backups were not frequent enough to compare against.",
     why:"Backups show changes, not reads, and most of the loss here is reads."},
    {t:"The database should have been encrypted.",
     why:"Encryption at rest protects a stolen disk. An attacker using your application's own credentials reads plaintext."}]},

  {q:"Which habit does most to shrink the next incident, before any of it happens?",
   options:[
    {t:"Giving each component only the access it uses, so a stolen credential opens one room rather than the building.",ok:true,
     why:"You cannot stop every entry. You can decide in advance how far each one gets."},
    {t:"Scanning dependencies for known vulnerabilities on every build.",
     why:"Worth doing. It narrows one route in, and does nothing about the blast radius of the others."},
    {t:"Requiring a security review before every release.",
     why:"It catches some things and slows everything. The access boundaries keep working while nobody is looking."}]}
 ],
};
