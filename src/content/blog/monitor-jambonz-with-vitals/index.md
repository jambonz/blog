---
title: "Know When Your Phone Calls Break: Monitoring jambonz with Vitals"
subtitle: "Place real test calls on a schedule, and get a Slack message when one fails"
date: 2026-12-15
description: "jambonz Vitals places real test calls through your jambonz system and alerts you when they fail. How to connect a system, add tests, and set up Slack alerts on the free plan."
author: "Dave Horton"
tags: ["monitoring", "alerting", "vitals", "self-hosted"]
draft: true
---

A server can look perfectly healthy while calls through it are failing. CPU is fine,
every process is running, and callers hear silence because a speech credential expired
last night. The only reliable way to know that calls work is to make one.

That is what [jambonz Vitals](https://vitals.jambonz.org) does. It places real calls
into your jambonz system on a schedule, checks what happens on each call, and alerts
you by email, Slack, PagerDuty or webhook when something is wrong.

In this post we'll connect a jambonz system, add a few tests, and set up a Slack alert.
Then we'll break the system on purpose to see what the alert looks like. Everything
here works on the free plan.

If you'd rather watch, this seven-minute video walks through the same steps:

<iframe width="560" height="315" src="https://www.youtube.com/embed/qcX8t4yZFn0" title="Monitoring jambonz with Vitals: setup, Slack alerts and a real outage" frameborder="0" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe>

Vitals is for self-hosted jambonz systems. If your account is on jambonz.cloud, our team
already monitors it for you.

## How Vitals Tests a jambonz System

Vitals acts as a carrier. It sends a SIP call to your jambonz system, and jambonz asks
Vitals for instructions using the same webhooks your own applications use. Vitals
replies with jambonz verbs, then listens to the call to check that the right thing
happened.

Each kind of check is called a **scenario**:

| Scenario | What it proves | Needs speech credentials? |
|---|---|---|
| Play tone & hang up | Calls are answered and audio arrives | No |
| DTMF gather | Keypad digits are collected correctly | No |
| Listen / stream websocket echo | Audio streams in both directions over a websocket | No |
| Speech-to-text (gather) | Your speech recognition vendor is working | Yes |
| Text-to-speech (say) | Your speech synthesis vendor is working | Yes |
| Cloud recording | Calls are recorded and can be retrieved | No, but needs recording storage |
| Direct call | A call routes onward to another number | No |
| SSL certificate expiry | A TLS certificate has enough time left | No (no call is placed) |

## Step 1: Connect Your jambonz System

Sign up at [vitals.jambonz.org](https://vitals.jambonz.org). You'll be asked for three
things from your jambonz portal: the API endpoint, your account SID, and an API key.
Click **Validate** and Vitals checks them before it creates anything.

![Connect your jambonz system: API endpoint, account SID and a masked API key, validated against the SIP realm, with auto-provisioning checked and the system named Acme Voice](./connect.png)

Your account needs a SIP realm. Leave **Auto-provision test routing** checked, and
Vitals creates the application, carrier and SIP gateway it needs in your jambonz
account. If you later delete the system from Vitals, it removes them again.

Next, click **Run the first test**. Vitals places a call, jambonz answers and plays a
tone, and you can watch each step as it happens.

![It works, your first test passed: the live timeline from the SIP INVITE through the answered call](./first-test.png)

## Step 2: Add More Tests

One passing call is a good start, but it only covers the basics. Under **Tests**, add
the scenarios that match what your applications rely on. For a voice agent, we suggest:

- **Listen / stream websocket echo**, because your agent's audio may travel this way
- **Speech-to-text**, set to the vendor you use in production
- **DTMF gather**, if callers ever use the keypad

You choose the speech vendor in the test's **Params** field:

```json
{ "vendor": "deepgram", "language": "en-US" }
```

![The Tests page with four tests on Acme Voice: websocket echo, speech to text, DTMF, and play tone and hang up](./tests.png)

Run each test once by hand before you schedule it, so that you start from a known good
state. Tests you run by hand never send alerts.

## Step 3: Add an Alert Destination

Alerts are set up in two parts. A **destination** says where to send them, and a
**schedule** says which tests to run and which destinations to notify. Start with the
destination.

For Slack, you need an incoming webhook URL:

1. Go to [api.slack.com/apps](https://api.slack.com/apps) and create an app from scratch
   in your workspace.
2. Open **Incoming Webhooks** and switch it on.
3. Click **Add New Webhook to Workspace**, pick a channel, and copy the URL.

In Vitals, go to **Schedules & alerts → Alert destinations** and click **Add destination**.
Choose **Slack**, give it a label, and paste the URL into **Target**.

![The Alert destinations tab with a Slack destination named alerts, delivered just now](./destinations.png)

Now click **Send test**. A sample alert should arrive in your channel, and the **Last
delivery** column will show whether it got there. Do this now, rather than finding out
during an outage that the URL was wrong.

The other destination types work the same way:

- **Email** takes one or more addresses, separated by commas.
- **PagerDuty** takes an Events API v2 routing key. Incidents open and resolve on
  their own.
- **Webhook** takes a URL, and Vitals posts the details to it as JSON.

## Step 4: Create a Schedule

On the **Schedules** tab, click **New schedule**. Name it, set how often it runs, tick
the tests to include, and tick your Slack destination. The free plan can run as often
as every 30 minutes.

![The new schedule form: every 30 minutes, all four tests, Confirm failures on with a 10 second retry and two failures required, alerts to Slack](./schedule.png)

Before you save, look at **Confirm failures before alerting**. When it is off, the first
failed call sends an alert. When it is on, Vitals retries the failing test after a short
delay and alerts you only if it keeps failing. With a 10 second delay and two failures
required, a one-time network blip stays quiet, and a real outage costs you only the
10 seconds plus the time of one more test call. We recommend turning it on.

## What a jambonz Vitals Alert Looks Like

To see the whole sequence, we stopped the feature server on our demo system and clicked
**Run now** on the schedule. Every test failed, Vitals retried each one 10 seconds later,
and they failed again. With the failure confirmed, the alerts went out, one for each
failing test:

![Four Slack alerts, one per test, each saying the test is failing on Acme Voice because call setup failed with SIP/2.0 480 Temporarily Unavailable](./slack-alert.png)

Each alert names the test and the system, gives the reason, and links to the run. The
run page shows how far the call got:

![The failed run: ERROR on attempt 2 of 2, call setup failed with SIP/2.0 480 Temporarily Unavailable, and the confirmation retry in the timeline](./failed-run.png)

With no feature server to take the call, jambonz rejected the INVITE with
**480 Temporarily Unavailable**, so Vitals marks the run as an error before any audio
was exchanged.

Each failing test has its own issue, so one outage that breaks four tests sends four
alerts. After that, you won't get a message for every failed call. Vitals treats each
failure as one open issue and sends a reminder every 30 minutes until it is fixed.

After we started the feature server again and ran the schedule, all four tests passed
and each issue closed with a recovery notice. The first calls after the restart were
also slow to set up, so two latency warnings opened and closed along the way:

![Slack recovery messages for each test, with how long it was failing, plus two latency warnings and their recoveries](./slack-recovery.png)

## Slow Calls and Expiring Certificates

Two other problems also send alerts.

**Slow calls.** Vitals measures how long each call takes to set up and how long jambonz
takes to call the webhook. The defaults are a warning at 500 ms and an error at
2 seconds, and you can change them for each system. A scheduled test that passes but
crosses a limit still opens an issue, so you hear about a slowdown before it becomes an
outage.

**Expiring certificates.** Once a day, Vitals checks the SIP TLS certificate on each of
your systems. By default it warns you when fewer than 28 days remain. This check is
built in, doesn't use up your schedule, and notifies every destination you've defined.

## Checking the Dashboard

The dashboard shows how each system has done over the last 24 hours and lists anything
that needs attention. The status board shows uptime from your scheduled tests over the
last 30 days.

![The dashboard after the outage: Acme Voice back to green, its 24-hour pass rate, and the recent problem runs under Needs attention](./dashboard.png)

## What Does jambonz Vitals Cost?

| | Free | Premium |
|---|---|---|
| Price | $0 | $40/month |
| Systems | 5 | 15 |
| Tests | 5 | 25 |
| Schedules | 1 | 10 |
| Most frequent schedule | Every 30 minutes | Every 5 minutes |
| Users | 5 | 20 |
| Alerts | Email, Slack, PagerDuty, webhook | Email, Slack, PagerDuty, webhook |

Neither plan limits calling minutes on the Vitals side. The test calls do run through
your jambonz system, so any speech vendor you test will bill you for that usage.

## Get Started

Create a free account at [vitals.jambonz.org](https://vitals.jambonz.org), connect a
system, and send yourself a test alert. If there's a scenario you'd like us to add, tell
us in the [jambonz community](https://community.jambonz.org/).
