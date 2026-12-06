import type {PickSet} from "../../model/types.ts";

const K8S = "https://kubernetes.io/docs/concepts/";

export const containers: PickSet = {
id:"containers",title:"Docker, and whether you need Kubernetes",
 blurb:"A container is a process with its own view of the filesystem. Everything after that is a question about how many machines you have.",
 mins:8,
 read:[
  {t:"What is Docker",src:"Docker",href:"https://docs.docker.com/get-started/docker-overview/",
   why:"Images, containers and the daemon, in the project's own words."},
  {t:"namespaces(7)",src:"man7",href:"https://man7.org/linux/man-pages/man7/namespaces.7.html",
   why:"The kernel feature a container actually is. Shorter than you expect."},
  {t:"Pods",src:"Kubernetes",href:K8S+"workloads/pods/",
   why:"Why the unit is a pod and not a container, and what the two share."},
  {t:"Nodes",src:"Kubernetes",href:K8S+"architecture/nodes/",
   why:"What a node is, what runs on it, and what happens when one disappears."}
 ],
 questions:[
  {q:"What is a container, underneath the tooling?",
   options:[
    {t:"An ordinary process on the host kernel, given its own view of the filesystem, network and process list.",ok:true,
     why:"Namespaces give it the private view, cgroups cap what it may use. There is no second kernel and no emulated machine."},
    {t:"A small virtual machine with its own kernel, started from an image.",
     why:"That is a VM. It boots a kernel and costs seconds and hundreds of megabytes; a container starts like a process."},
    {t:"A packaging format, unpacked into a directory and run with a wrapper script.",
     why:"The image is close to that. The isolation while it runs is the part a tarball does not give you."}]},

  {q:"What problem did Docker actually solve?",
   options:[
    {t:"The build output now carries its own dependencies, so what you tested is what runs, on your laptop and in production.",ok:true,
     why:"Before it, the artifact was a jar or a directory and the environment was configured separately, by hand or by Chef. The gap between them was where the night went."},
    {t:"Isolation between processes on one machine.",
     why:"The kernel already had namespaces and cgroups. Docker made them usable, it did not invent them."},
    {t:"Running many applications on one server without them fighting over ports.",
     why:"A real convenience, and a long way short of why it spread."}]},

  {q:"Container, pod, node. How do they sit?",
   options:[
    {t:"A node is a machine. It runs pods. A pod is one or more containers that share a network address and can share a disk.",ok:true,
     why:"The pod exists so a sidecar — a log shipper, a proxy — can reach the main container on localhost and live and die with it."},
    {t:"A node is a machine, a pod is the Kubernetes word for a container, and a container is the image running.",
     why:"A pod usually holds one container, which makes this look right until the day you add a sidecar."},
    {t:"A pod is a group of nodes that a container can be scheduled onto.",
     why:"The nesting is the other way round: nodes hold pods, pods hold containers."}]},

  {q:"What problem does Kubernetes solve that Docker does not?",
   options:[
    {t:"Keeping a stated number of copies running across many machines when some of them fail, and giving them a stable address while they move.",ok:true,
     why:"You tell it what should be true; it keeps making that true. That is a different job from starting a container."},
    {t:"Building and distributing images.",
     why:"It pulls images. Building and storing them is a registry and a build system."},
    {t:"Isolating applications from each other more strongly.",
     why:"Same kernel, same namespaces. The isolation story is the one Docker already had."}]},

  {q:"One application, one database, forty requests a second, two engineers. Kubernetes?",
   options:[
    {t:"No. A couple of machines running containers, or a managed platform, will carry this for years.",ok:true,
     why:"The cluster is a second system to run. At this size it needs more attention than the thing it is hosting."},
    {t:"Yes, so that growth does not mean a migration later.",
     why:"A migration you may never need, paid for in full today."},
    {t:"Yes, because rolling deploys and health checks are worth having at any size.",
     why:"Worth having, and available from a load balancer and a deploy script, or from your platform."}]},

  {q:"What makes a team genuinely better off on Kubernetes?",
   options:[
    {t:"Many services, several teams shipping on their own schedule, and enough machines that placing work on them by hand has become somebody's job.",ok:true,
     why:"It is a bin-packing and a self-service problem. Both only exist once there is more than one team and more than a handful of machines."},
    {t:"A need for autoscaling under spiky traffic.",
     why:"Your cloud's own scaling groups do that, and they do not come with a control plane to run."},
    {t:"A requirement to run the same thing in several clouds.",
     why:"Portable in theory. In practice the storage, the load balancers and the identity are still per cloud."}]},

  {q:"The team is sold on containers but not on a cluster. What is the sensible middle?",
   options:[
    {t:"A managed container runner: you hand it an image and a count, it runs them. Cloud Run, ECS, Fly, a PaaS.",ok:true,
     why:"You keep the image as the deploy artifact and give up the scheduler, which is the part that needs an owner."},
    {t:"Docker Compose on one large machine, with a second one ready as a spare.",
     why:"Fine until that machine reboots. Workable, but you are now the failover."},
    {t:"A single-node Kubernetes cluster, so the move to many nodes is easy later.",
     why:"You pay all the complexity and get none of the scheduling, which was the reason for it."}]},

  {q:"Your pods keep being killed and restarted under load. What is the likeliest cause?",
   options:[
    {t:"The memory limit on the container is below what it uses at peak, so the kernel kills it.",ok:true,
     why:"A CPU limit throttles; a memory limit kills. The restart loop that follows is the usual first lesson in setting limits."},
    {t:"The node ran out of CPU and the scheduler moved them.",
     why:"CPU pressure makes things slow, not dead. Eviction for CPU is not a thing."},
    {t:"The readiness probe failed, so Kubernetes restarted them.",
     why:"A failed readiness probe takes a pod out of the load balancer. It is the liveness probe that restarts it."}]}
 ],
};
