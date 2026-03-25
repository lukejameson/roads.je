# Analytics Setup - Umami

This project uses [Umami Analytics](https://umami.is/) for privacy-focused visitor statistics.

## Setup Instructions

### 1. Install and Configure Umami

Follow the [Umami installation guide](https://umami.is/docs/install) to set up your self-hosted Umami instance.

### 2. Create a Website in Umami

1. Log into your Umami dashboard
2. Click "Add Website"
3. Enter your website details (name, domain)
4. Copy the **Website ID** that's generated

### 3. Configure Environment Variables

Add these variables to your `.env` file:

```bash
PUBLIC_UMAMI_WEBSITE_ID=your-website-id-from-umami
PUBLIC_UMAMI_URL=https://your-umami-instance.com
```

**Important:** The `PUBLIC_` prefix is required for SvelteKit to make these variables available on the client-side.

### 4. Restart Your Application

After adding the environment variables, restart your application:

```bash
npm run dev
```

## Tracked Events

The following user interactions are tracked:

### Reports
- `report-submitted` - When a user successfully submits a road closure report
  - Properties: `type`, `severity`, `has_photos`, `has_description`
- `report-submit-error` - When a report submission fails
- `photos-uploaded` - When photos are uploaded
  - Properties: `count`

### Voting
- `vote-cast` - When a user votes on a report
  - Properties: `vote_type` (confirm/dispute/resolved)

### Map Interactions
- `closure-clicked` - When a user clicks on a closure marker
  - Properties: `source` (official/user)
- `legend-opened` - When a user opens the map legend

### Filters
- `filter-type-toggled` - When a closure type filter is toggled
  - Properties: `type`, `enabled`
- `filter-severity-toggled` - When a severity filter is toggled
  - Properties: `severity`, `enabled`
- `filter-source-toggled` - When official/user source filter is toggled
  - Properties: `source`, `enabled`
- `filter-date-applied` - When date filter is applied
- `filter-date-cleared` - When date filter is cleared

## Viewing Analytics

Access your Umami dashboard to view:

1. **Page Views & Unique Visitors** - Overall traffic metrics
2. **Geographic Location** - Where visitors are accessing from
3. **Referral Sources** - How users find your site
4. **Custom Events** - All the tracked interactions listed above

## Privacy

Umami is privacy-focused and GDPR-compliant:
- No cookies used
- No personal data collected
- All data is anonymized
- No cross-site tracking

## Disabling Analytics

To disable analytics, simply remove or comment out the `PUBLIC_UMAMI_*` environment variables and restart the application.
