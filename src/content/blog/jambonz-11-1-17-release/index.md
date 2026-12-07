---
title: "jambonz 11.1.17: a harder target on AWS"
date: 2026-12-07
description: "jambonz 11.1.17 brings least privilege between server tiers, a non-admin database login, private subnets and Session Manager access to the AWS CloudFormation templates, plus LLM fallback and simulations for voice AI agents."
author: "Dave Horton"
tags: ["release", "security", "aws", "cloudformation", "self-hosting"]
draft: true
faq:
  - question: "Do I have to turn on the new security group rules?"
    answer: "No. On medium and large CloudFormation stacks they apply to every new stack, and to existing stacks when you update them to the 11.1.17 template. If something of your own reached jambonz servers from elsewhere in the VPC, such as a database client on a bastion host or a metrics scraper, add a rule for it."
  - question: "Which database login do the jambonz applications use?"
    answer: "On medium and large they connect as jambonz_app, which can read and write the jambones schema and nothing else. Only the web servers hold the master credentials, and they use them at boot to create and migrate the schema."
  - question: "Can I run jambonz on AWS without public IP addresses on my servers?"
    answer: "Yes, on large. Set PrivateSubnets=true and every tier except SIP, RTP and the web load balancer runs in private subnets. It requires WebServerDeployment=autoscaling-alb and must be chosen when you create the stack."
  - question: "Can I manage the servers without opening SSH?"
    answer: "Yes, on large. Set EnableSessionManager=true to reach the servers through AWS Systems Manager. No SSH port is opened, and KeyName and AllowedSshCidr can be left blank."
  - question: "Does updating an existing stack to 11.1.17 need downtime?"
    answer: "The switch to the jambonz_app login on medium and large needs one maintenance window: replace the web servers first, then every other server. The Database logins section of the medium and large READMEs gives the procedure."
---
jambonz 11.1.17 is out. It brings new features for voice AI agents, but this post is mostly about
something else: the AWS CloudFormation templates. On medium and large deployments, these
templates now apply least privilege between your servers by default. On large, they can also keep
most of your servers off the public internet entirely.

## Least privilege between tiers

A jambonz cluster is a set of tiers: SBC (SIP and RTP), feature servers, web, monitoring and
recording. In 11.1.17, every rule between jambonz servers names two things: the security group of the tier that is allowed to
connect, and the port it connects on. A tier can reach only the ports it actually uses.

- Only the tiers that use the database can reach it. On large, the RTP servers have no path to
  MySQL or Redis at all.
- Admin and diagnostic ports, such as Grafana, Jaeger and SIP capture retrieval, are reachable only
  from the server they run on, through nginx and the API server.
- Ports that no jambonz component uses from another server are closed.

This applies to every new medium and large stack, and to existing stacks when you update them.
There is no switch to turn it on. If something of your own relied on reaching jambonz servers from
elsewhere in the VPC, such as a database client on a bastion host, a metrics scraper or an
application calling the API directly, add a rule for it.

## The applications no longer use the database admin login

The jambonz applications on medium and large now connect to Aurora as `jambonz_app`. That login
can read and write the `jambones` schema and do nothing else: it cannot change the schema, reach
other schemas or create users. Only the web servers hold the master credentials. They use them at
boot to create and migrate the schema, and never at run time. A compromised feature server or SBC
no longer carries the keys to the whole database.

## Large: private subnets

Set `PrivateSubnets=true` to run every tier except SIP, RTP and the web load balancer in private
subnets with no public IP addresses. Outbound traffic, such as webhooks and speech vendors, goes
through a NAT gateway in each availability zone. The `NatGatewayIPs` stack output gives their
addresses, so your endpoints can allowlist exactly two IPs. Private subnets require
`WebServerDeployment=autoscaling-alb`, and you choose them when you create the stack.

## Large: Session Manager instead of SSH

Set `EnableSessionManager=true` to reach your servers through AWS Systems Manager. No SSH port is
opened, `KeyName` and `AllowedSshCidr` can be left blank, and every session is authorized by IAM
and logged in CloudTrail. Together with private subnets, this suits deployments that face a
security review or a compliance requirement to keep servers off the internet.

## Also in 11.1.17

- **LLM fallback for agents.** The `agent` verb can switch to a backup LLM when the current one
  fails: a bad key, no credit, rate limits or a slow first token. The conversation carries over.
- **Agent simulations.** Run an agent application as a text session, with an LLM persona playing
  the caller and a judge scoring the result. No phone call is needed.
- **Better barge-in.** Short answers ("yes", "no") and command words ("stop", "wait") now interrupt
  the agent under `interruptPrediction`, in English and Spanish.
- **Warm transfers** play their confirm prompt, and report which step failed.
- **Speechmatics on-premises** speech-to-text, **Gemini voices** in streaming text-to-speech, and
  **AWS Polly** for agents.
- **A new recording uploader**, rewritten in Go and running as a drop-in replacement.

## Upgrading

New stacks get all of this automatically. If you are updating a medium or large stack created
before 11.1.17, the switch to the `jambonz_app` login needs one maintenance window: replace the web
servers first, then every other server. See "Database logins" in the
[medium](https://github.com/jambonz-selfhosting/cloudformation/tree/main/medium#database-logins)
and [large](https://github.com/jambonz-selfhosting/cloudformation/tree/main/large#database-logins)
READMEs.

The AMIs are public in 30 regions for amd64 and arm64. The full release notes are in the
[changelog](https://docs.jambonz.org/changelog).
