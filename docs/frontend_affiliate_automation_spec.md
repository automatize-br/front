# Affiliate Automation Platform --- Frontend Specification

## 1. Document Purpose

This document defines the frontend product specification derived from
the uploaded product demonstration video.

The reference product is an affiliate-automation SaaS that centralizes:

-   product discovery;
-   affiliate-link conversion;
-   product catalog management;
-   WhatsApp-connected accounts;
-   WhatsApp group management;
-   group monitoring;
-   offer distribution;
-   scheduled sending;
-   automatic dispatch;
-   AI-assisted message generation;
-   message templates;
-   automation commands;
-   group analytics;
-   operational reports;
-   configuration.

This document is an **original implementation specification**. It should
reproduce the observed functional concepts, not copy the reference
product's brand, proprietary assets, source code, or exact visual
identity.

------------------------------------------------------------------------

# 2. Technology Stack

## Required

-   React
-   TypeScript
-   Vite
-   React Router
-   Zustand
-   TanStack Query
-   Axios or Fetch through a centralized API client
-   CSS/Tailwind according to the project's design-system decision
-   Chart library for dashboards
-   Zod or equivalent runtime validation

## Development Rules

-   TypeScript strict mode.
-   English names for files, folders, components, hooks, functions,
    variables and routes.
-   Components must have a single responsibility.
-   API calls must not be made directly from UI components.
-   Server state and local UI state must be separated.
-   Authentication state must be centralized.
-   Loading, empty, error and success states are required for
    asynchronous screens.

------------------------------------------------------------------------

# 3. Product Concept

The frontend is a dashboard for affiliate operators.

The primary workflow is:

``` text
Connect Accounts
      ↓
Import / Discover Products
      ↓
Convert Affiliate Link
      ↓
Save Product
      ↓
Create Message
      ↓
Select Groups
      ↓
Send Now OR Schedule
      ↓
Monitor Delivery
      ↓
Analyze Results
```

The frontend must make this workflow obvious.

------------------------------------------------------------------------

# 4. Reference Product Features Observed in the Video

The following features were directly visible in the demonstration:

1.  Dashboard.
2.  WhatsApp section.
3.  Send Messages.
4.  Link Conversion.
5.  Products.
6.  Offer Showcase.
7.  Sending Groups.
8.  Monitoring Groups.
9.  Scheduling.
10. Send reports.
11. Group analysis.
12. Automatic dispatch.
13. Automation group.
14. Templates.
15. Platform configuration.
16. Advanced settings.
17. Global search/command palette.
18. Product search and filters.
19. Immediate product sending.
20. Scheduled product sending.
21. Product previews.
22. AI-assisted message generation.
23. Platform distribution percentages.
24. Randomized sending intervals.
25. Working-hour configuration.
26. Minimum/maximum products per execution.
27. Group status filters.
28. WhatsApp account filters.
29. Group activation switches.
30. Monitoring activation switches.

Some backend capabilities, especially WhatsApp group mechanics and
marketplace integrations, are not fully visible in the video and
therefore are marked as implementation assumptions.

------------------------------------------------------------------------

# 5. Global Layout

## Desktop

Use:

``` text
┌─────────────────────────────────────────────────────┐
│ Top Bar                                              │
├───────────────┬─────────────────────────────────────┤
│ Sidebar       │ Page Content                         │
│               │                                      │
│ Navigation    │ Header                               │
│               │ Cards                                │
│               │ Tables / Forms / Charts              │
│               │                                      │
└───────────────┴─────────────────────────────────────┘
```

## Top Bar

Must contain:

-   global search;
-   current plan;
-   help;
-   user avatar;
-   user menu.

## Sidebar

Sections:

### Main

-   Dashboard

### Essential

-   WhatsApp
-   Send Messages
-   Link Conversion
-   Products
-   Offer Showcase
-   Sending Groups
-   Monitoring Groups
-   Scheduling

### Reports

-   Sends
-   Group Analysis

### Settings

-   Settings

The labels may be changed for the final product, but the information
architecture should remain equivalent.

------------------------------------------------------------------------

# 6. Route Structure

Recommended routes:

``` text
/dashboard

/whatsapp

/messages

/link-conversion

/products

/offers

/sending-groups

/monitoring-groups

/schedules

/reports/sends

/reports/groups

/settings

/settings/automatic-dispatch

/settings/automation-group

/settings/templates

/settings/platforms

/settings/advanced
```

Additional routes:

``` text
/login
/register
/forgot-password
/account
/billing
```

------------------------------------------------------------------------

# 7. Frontend Folder Structure

``` text
src/
├── app/
│   ├── App.tsx
│   ├── providers/
│   └── router/
│
├── components/
│   ├── ui/
│   ├── forms/
│   ├── tables/
│   ├── charts/
│   ├── modals/
│   └── feedback/
│
├── features/
│   ├── authentication/
│   ├── dashboard/
│   ├── whatsapp/
│   ├── messages/
│   ├── link-conversion/
│   ├── products/
│   ├── offers/
│   ├── sending-groups/
│   ├── monitoring-groups/
│   ├── schedules/
│   ├── reports/
│   └── settings/
│
├── layouts/
│   ├── AuthLayout.tsx
│   └── DashboardLayout.tsx
│
├── pages/
│
├── services/
│   ├── apiClient.ts
│   ├── authenticationApi.ts
│   ├── whatsappApi.ts
│   ├── productsApi.ts
│   ├── messagesApi.ts
│   ├── groupsApi.ts
│   ├── schedulesApi.ts
│   ├── reportsApi.ts
│   └── settingsApi.ts
│
├── stores/
│   ├── authenticationStore.ts
│   ├── uiStore.ts
│   └── settingsStore.ts
│
├── hooks/
├── types/
├── constants/
└── utils/
```

------------------------------------------------------------------------

# 8. Authentication

## Screens

-   Login
-   Registration
-   Password recovery
-   Account verification
-   Session expiration

## Frontend Requirements

-   Persist authentication state safely.
-   Centralize token handling.
-   Redirect unauthenticated users.
-   Refresh session when required.
-   Handle expired sessions globally.
-   Never expose provider secrets to the browser.

------------------------------------------------------------------------

# 9. Dashboard

## Purpose

Provide an operational overview.

## Cards

Observed concepts:

-   messages sent;
-   connected instances/accounts;
-   pending schedules.

Recommended additional cards:

-   active sending groups;
-   monitored groups;
-   products available;
-   messages failed;
-   messages scheduled.

## Charts

Recommended:

-   messages sent by day;
-   successful vs failed sends;
-   active groups;
-   participant growth;
-   affiliate clicks when available.

## Time Filters

``` text
Yesterday
Today
Last 7 Days
This Month
Last 30 Days
```

------------------------------------------------------------------------

# 10. WhatsApp

## Purpose

Manage connected WhatsApp accounts/instances.

## Screen

Display:

-   account name;
-   connection status;
-   provider;
-   phone identifier when permitted;
-   last synchronization;
-   connected groups;
-   disconnect action;
-   reconnect action.

Possible statuses:

``` text
CONNECTED
CONNECTING
DISCONNECTED
ERROR
EXPIRED
```

## Important Constraint

The frontend must not assume that every WhatsApp provider supports group
automation.

The backend must expose provider capabilities.

Example:

``` typescript
interface WhatsAppCapabilities {
    supportsGroups: boolean;
    supportsGroupMessages: boolean;
    supportsScheduledMessages: boolean;
    supportsMedia: boolean;
}
```

If a capability is unavailable, the UI must disable the corresponding
feature instead of pretending it is supported.

------------------------------------------------------------------------

# 11. Send Messages

## Purpose

Allow manual message sending.

## Workflow

``` text
Select WhatsApp Account
        ↓
Select Groups
        ↓
Select Template
        ↓
Insert Product
        ↓
Preview
        ↓
Send
```

## Required UI

-   account selector;
-   group selector;
-   template selector;
-   message editor;
-   product selector;
-   preview;
-   send button;
-   confirmation dialog.

## Safety

Bulk sending must require explicit confirmation.

The UI should display:

-   number of groups;
-   estimated recipients;
-   selected account;
-   message preview.

------------------------------------------------------------------------

# 12. Link Conversion

## Purpose

Convert supported marketplace/product URLs into affiliate-ready URLs.

## Screen

``` text
Product URL
[____________________________]

[Convert Link]
```

Result:

``` text
Original URL
Affiliate URL
Marketplace
Tracking identifier
```

Actions:

-   copy;
-   save product;
-   open product;
-   create message.

## States

-   unsupported URL;
-   invalid URL;
-   conversion pending;
-   conversion successful;
-   provider unavailable.

------------------------------------------------------------------------

# 13. Products

## Product Grid

The video shows product cards with:

-   product image;
-   discount badge;
-   marketplace;
-   title;
-   original price;
-   current price;
-   commission;
-   actions.

Actions:

``` text
View
Send
Schedule
Save
Delete
```

## Filters

-   marketplace;
-   category;
-   discount;
-   price;
-   saved status;
-   availability;
-   search.

## Search

Search by:

-   product name;
-   marketplace;
-   external product ID.

------------------------------------------------------------------------

# 14. Product Details

Product detail view should contain:

-   title;
-   images;
-   prices;
-   discount;
-   marketplace;
-   commission;
-   original URL;
-   affiliate URL;
-   coupon information;
-   product metadata;
-   message preview.

Actions:

-   convert link;
-   save;
-   create template message;
-   send;
-   schedule.

------------------------------------------------------------------------

# 15. Product Sending Modal

Observed in the video:

``` text
Send Product

Schedule Dispatch
    Date
    Time

Send Now
    Dispatch immediately
```

The modal must make the two choices explicit.

## Immediate Dispatch

Display a strong warning:

> The message will be sent immediately to the selected active groups.

Require confirmation.

## Scheduled Dispatch

Allow:

-   date;
-   time;
-   timezone.

------------------------------------------------------------------------

# 16. Sending Groups

## Purpose

Select groups that can receive offers.

## Cards

-   total groups;
-   active groups / plan limit.

## Table

Columns:

-   group name;
-   WhatsApp account;
-   participants;
-   send offers.

## Filters

-   status;
-   account;
-   search.

## Toggle

``` text
sendOffers
```

The frontend must show the current server state.

------------------------------------------------------------------------

# 17. Monitoring Groups

Similar to Sending Groups.

Columns:

-   group name;
-   WhatsApp account;
-   monitoring status.

Cards:

-   total groups;
-   monitored groups / limit.

Search and filters are required.

------------------------------------------------------------------------

# 18. Scheduling

The video exposes scheduling as a dedicated navigation item.

The screen should provide:

-   scheduled messages;
-   scheduled products;
-   target groups;
-   account;
-   execution date;
-   execution status.

Statuses:

``` text
PENDING
PROCESSING
SENT
FAILED
CANCELLED
```

Actions:

-   view;
-   cancel;
-   retry failed execution.

------------------------------------------------------------------------

# 19. Automatic Dispatch

## Purpose

Automatically choose products and send offers according to user rules.

## Main Toggle

``` text
Enable Automatic Daily Dispatch
```

## Configuration

### Working Hours

``` text
startTime
endTime
```

### Random Sending Interval

``` text
minIntervalMinutes
maxIntervalMinutes
```

### Products Per Execution

``` text
minProducts
maxProducts
```

### Marketplace Distribution

Example:

``` text
Shopee       50%
Amazon       25%
Mercado Livre 25%
```

The frontend must validate:

``` text
total = 100%
```

or the configured rule allowing zero values.

------------------------------------------------------------------------

# 20. Automatic Dispatch Explanation

The interface must clearly explain:

1.  The system selects eligible products.
2.  It applies marketplace distribution.
3.  It chooses a number of products within the configured range.
4.  It schedules sends within the working window.
5.  It uses randomized intervals.
6.  It generates the message using the selected template/AI option.
7.  It sends through the selected WhatsApp provider.
8.  It records the result.

------------------------------------------------------------------------

# 21. Automation Group

The reference product uses a special WhatsApp group as a command
interface.

The frontend must allow the user to select:

``` text
Automation Group
```

The screen should explain:

> This group acts as a command center for automation commands.

## Commands

Observed concepts:

``` text
product-dispatch
preview
converter
automatic-dispatch-on
```

The final command names should be configurable.

## Command Documentation

Display:

-   command;
-   purpose;
-   example;
-   expected result.

------------------------------------------------------------------------

# 22. Message Templates

## Template Creation

Fields:

-   template name;
-   marketplace;
-   use AI;
-   message content.

## Variables

The video shows concepts equivalent to:

``` text
productName
originalPrice
discountPrice
discountPercentage
productLink
marketplaceCoupon
condition
```

Use a typed variable system.

Example:

``` text
{{product.name}}
{{product.price.original}}
{{product.price.current}}
{{product.discountPercentage}}
{{product.affiliateUrl}}
```

Avoid free-form arbitrary variables when possible.

------------------------------------------------------------------------

# 23. Template Editor

Features:

-   text editor;
-   variable insertion;
-   preview;
-   save;
-   edit;
-   duplicate;
-   delete.

## AI Rewrite

Optional switch:

``` text
Improve message with AI
```

The UI should show that AI-generated content is a suggestion and should
be reviewed before enabling automatic use.

------------------------------------------------------------------------

# 24. Offer Showcase

The video exposes a "showcase" concept.

Recommended MVP:

-   public offer page;
-   product cards;
-   marketplace filter;
-   category filter;
-   search;
-   product detail;
-   affiliate CTA.

Future:

-   custom domain;
-   SEO;
-   branding;
-   custom pages.

------------------------------------------------------------------------

# 25. Group Analysis

## Metrics

Observed concepts:

-   total groups;
-   total participants;
-   daily balance.

## Time Filters

``` text
Yesterday
Today
Last 7 Days
This Month
Last 30 Days
```

## Chart

Participant flow:

``` text
Entries
Balance
Exits
```

The chart must remain usable even when data is incomplete.

------------------------------------------------------------------------

# 26. Send Reports

Report screen should provide:

-   total sends;
-   successful sends;
-   failed sends;
-   scheduled sends;
-   cancelled sends;
-   messages by marketplace;
-   messages by group;
-   messages by account.

Filters:

-   date range;
-   account;
-   group;
-   marketplace;
-   status.

------------------------------------------------------------------------

# 27. Global Search / Command Palette

The video shows a global search modal.

It should support:

-   navigation;
-   products;
-   groups;
-   templates;
-   commands.

Keyboard support:

``` text
Ctrl + K
```

Actions:

-   navigate;
-   select;
-   open.

------------------------------------------------------------------------

# 28. Settings

Settings landing page should expose cards for:

-   Automatic Dispatch
-   Automation Group
-   Site
-   Templates
-   Platforms
-   Advanced Settings

------------------------------------------------------------------------

# 29. Platforms

Manage supported marketplaces.

Example:

``` text
Shopee
Amazon
Mercado Livre
```

Each integration should display:

-   connection status;
-   authorization status;
-   last synchronization;
-   reconnect;
-   disconnect.

------------------------------------------------------------------------

# 30. Advanced Settings

Potential settings:

-   timezone;
-   default account;
-   default template;
-   retry policy;
-   notification preferences;
-   product retention;
-   API/provider status.

------------------------------------------------------------------------

# 31. State Management

Use Zustand for:

-   authentication;
-   UI preferences;
-   selected workspace/account;
-   command palette state;
-   modal state.

Use TanStack Query for:

-   products;
-   groups;
-   schedules;
-   reports;
-   server configuration;
-   provider status.

Do not store server collections permanently in Zustand unless there is a
specific reason.

------------------------------------------------------------------------

# 32. API Client

Create one centralized client.

Responsibilities:

-   base URL;
-   authentication;
-   request headers;
-   response normalization;
-   error handling;
-   retry policy;
-   request ID.

Example:

``` text
services/apiClient.ts
```

Feature services use the client:

``` text
productsApi.search()
productsApi.getById()
productsApi.send()
productsApi.schedule()
```

------------------------------------------------------------------------

# 33. UI States

Every API-backed screen requires:

### Loading

Use skeletons where appropriate.

### Empty

Explain why the list is empty and provide the next action.

### Error

Display a user-friendly message and retry action.

### Success

Use toast or inline feedback.

### Permission Error

Explain that the required account/provider permission is unavailable.

------------------------------------------------------------------------

# 34. Feature Implementation Stages

## Stage 0 --- Foundation

Implement:

-   React project;
-   TypeScript;
-   router;
-   dashboard layout;
-   sidebar;
-   top bar;
-   API client;
-   authentication;
-   error boundary;
-   design system.

Deliverable:

Authenticated dashboard shell.

------------------------------------------------------------------------

## Stage 1 --- Dashboard

Implement:

-   KPI cards;
-   time filters;
-   message chart;
-   connection status;
-   pending schedules.

Deliverable:

Operational dashboard.

------------------------------------------------------------------------

## Stage 2 --- WhatsApp Accounts

Implement:

-   account list;
-   connection status;
-   provider capability display;
-   connect/disconnect flows.

Deliverable:

Connected messaging provider visible in the UI.

------------------------------------------------------------------------

## Stage 3 --- Products and Link Conversion

Implement:

-   URL input;
-   link conversion;
-   product search;
-   product grid;
-   product details;
-   save product.

Deliverable:

Complete product ingestion workflow.

------------------------------------------------------------------------

## Stage 4 --- Groups

Implement:

-   sending groups;
-   monitoring groups;
-   filters;
-   toggles;
-   account association.

Deliverable:

Group management.

------------------------------------------------------------------------

## Stage 5 --- Messaging

Implement:

-   message composer;
-   templates;
-   product variables;
-   preview;
-   immediate send;
-   send confirmation.

Deliverable:

Manual sending.

------------------------------------------------------------------------

## Stage 6 --- Scheduling

Implement:

-   schedule modal;
-   schedule list;
-   cancel;
-   retry;
-   status tracking.

Deliverable:

Scheduled messaging.

------------------------------------------------------------------------

## Stage 7 --- Automatic Dispatch

Implement:

-   automatic dispatch toggle;
-   working hours;
-   randomized interval;
-   product limits;
-   marketplace distribution.

Deliverable:

Rule-based automatic dispatch UI.

------------------------------------------------------------------------

## Stage 8 --- AI

Implement:

-   AI template improvement;
-   AI product message generation;
-   preview;
-   user approval;
-   optional automatic generation.

Deliverable:

AI-assisted messaging.

------------------------------------------------------------------------

## Stage 9 --- Reports and Analytics

Implement:

-   send reports;
-   group analysis;
-   participant flow;
-   filters;
-   date ranges.

Deliverable:

Operational intelligence.

------------------------------------------------------------------------

## Stage 10 --- Offer Showcase

Implement:

-   public offer pages;
-   search;
-   filters;
-   product details;
-   affiliate CTA.

Deliverable:

Public offer surface.

------------------------------------------------------------------------

# 35. Frontend API Contracts

Expected endpoint groups:

``` text
/authentication
/whatsapp
/products
/link-conversion
/groups
/monitoring-groups
/messages
/templates
/schedules
/automatic-dispatch
/automation-group
/reports
/analytics
/settings
/platforms
```

Exact endpoints are defined by the API document.

------------------------------------------------------------------------

# 36. API Key Security

No secret marketplace, WhatsApp or AI API key may exist in React source
code.

Correct:

``` text
React
  ↓
Backend
  ↓
Provider
```

Incorrect:

``` text
React
  ↓
Marketplace Secret
  ↓
Provider
```

Frontend environment variables may only contain values explicitly
intended to be public.

------------------------------------------------------------------------

# 37. Integration Setup UI

Each provider should have a guided setup screen.

Example:

``` text
1. Create provider account
2. Create application
3. Obtain credentials
4. Enter credentials
5. Test connection
6. Authorize account
7. Save
```

Never display secrets after saving.

------------------------------------------------------------------------

# 38. UX Rules for Automation

Automation must be explicit.

The interface must always show:

-   what will happen;
-   when it will happen;
-   which account will be used;
-   which groups are affected;
-   how many messages may be sent.

Automatic actions should have:

-   enable/disable state;
-   configuration summary;
-   recent execution;
-   error state;
-   pause action.

------------------------------------------------------------------------

# 39. Compliance and Abuse Prevention

The product must not be designed around bypassing marketplace or
WhatsApp restrictions.

The UI should support:

-   user-controlled groups;
-   explicit sending configuration;
-   rate limits;
-   pause automation;
-   audit logs;
-   failed-send reporting.

Integrations must follow the terms and technical capabilities of the
selected provider.

------------------------------------------------------------------------

# 40. Definition of Done

A frontend feature is complete when:

-   [ ] route exists;
-   [ ] API integration exists;
-   [ ] loading state exists;
-   [ ] empty state exists;
-   [ ] error state exists;
-   [ ] success feedback exists;
-   [ ] responsive layout exists;
-   [ ] permission/capability states exist;
-   [ ] manual flow works;
-   [ ] confirmation exists for consequential actions;
-   [ ] no secret is exposed;
-   [ ] TypeScript has no avoidable errors;
-   [ ] feature documentation exists.

------------------------------------------------------------------------

# 41. Final Frontend Principle

The frontend should make a complex automation system feel simple.

The primary UX principle is:

``` text
Discover → Configure → Preview → Confirm → Automate → Monitor
```

The user should always understand what the system is going to do before
an automated or bulk operation is enabled.
