<script lang="ts">
  import SEO from '$lib/components/SEO.svelte';
  import { generateMetaTags } from '$lib/utils/seo';

  const seoData = generateMetaTags({
    title: 'Changelog',
    description:
      "See what's new in roads.je - the latest features, improvements, and bug fixes.",
    keywords: [
      'roads.je changelog',
      'updates',
      'new features',
      'release notes',
    ],
  });

  const changelog = [
    {
      version: '1.6.0',
      date: '2026-02-03',
      changes: [
        {
          type: 'improvement',
          text: 'Migrated from Mapbox to MapLibre and OpenFreeMap for free, open-source map tiles',
        },
        {
          type: 'improvement',
          text: 'New custom map style with better road visibility and less clutter',
        },
        {
          type: 'improvement',
          text: 'Improved road rendering order - major roads now display on top of minor roads',
        },
        {
          type: 'improvement',
          text: 'Road names now render above closure lines for better readability',
        },
        {
          type: 'improvement',
          text: 'Closure lines now have rounded ends for a cleaner appearance',
        },
        {
          type: 'improvement',
          text: 'Closure severity-based rendering - major closures display on top',
        },
        {
          type: 'improvement',
          text: 'Added closure type labels at high zoom levels',
        },
        {
          type: 'improvement',
          text: 'Different minimum zoom levels for mobile (11) and desktop (13)',
        },
      ],
    },
    {
      version: '1.5.1',
      date: '2026-01-31',
      changes: [
        {
          type: 'feature',
          text: 'New search system using complete Jersey road and postcode data from ArcGIS',
        },
        {
          type: 'improvement',
          text: 'Fuzzy search support - find roads even with typos or partial matches',
        },
        {
          type: 'improvement',
          text: 'Search now works offline using cached road and postcode data',
        },
        {
          type: 'improvement',
          text: 'Faster search results with PostgreSQL full-text search',
        },
      ],
    },
    {
      version: '1.5.0',
      date: '2026-01-26',
      changes: [
        {
          type: 'improvement',
          text: 'Complete UI refactor for cleaner, more minimal design',
        },
        {
          type: 'improvement',
          text: 'Switched to system fonts for faster load times and better performance',
        },
        {
          type: 'improvement',
          text: 'Simplified map architecture for better maintainability',
        },
        {
          type: 'improvement',
          text: 'Admin dashboard redesigned with tab-based layout',
        },
        {
          type: 'improvement',
          text: 'Streamlined navigation with simplified styling',
        },
        {
          type: 'improvement',
          text: 'Better rendering performance with simplified layer management',
        },
        {
          type: 'improvement',
          text: 'Smaller bundle size through code cleanup',
        },
        {
          type: 'fix',
          text: 'Improved code maintainability by removing unnecessary abstractions',
        },
      ],
    },
    {
      version: '1.4.0',
      date: '2026-01-21',
      changes: [
        {
          type: 'feature',
          text: 'Quick date selector buttons for Today, next 7 days and next 30 days',
        },
        {
          type: 'feature',
          text: 'Live location tracking with compass-based map rotation - continuously follow your position and direction while driving or walking',
        },
        {
          type: 'feature',
          text: 'Directional cone indicator showing which way you\'re facing (similar to Google Maps)',
        },

        {
          type: 'feature',
          text: 'Time-aware closure display - closures automatically show as active, finished, or upcoming based on their start/end times',
        },
        {
          type: 'feature',
          text: 'Visual distinction: active closures shown in full color, finished closures grayed out with reduced opacity',
        },
        {
          type: 'feature',
          text: 'Time status badges in popups - "Active Now" (green), "Finished" (gray), "Not Yet Active" (blue)',
        },
        {
          type: 'feature',
          text: 'Relative time descriptions - see "Ended 2 hours ago" or "Starts in 3 hours" in closure details',
        },
        {
          type: 'feature',
          text: 'New filter option to show/hide finished and upcoming closures',
        },
        {
          type: 'improvement',
          text: 'Road signs now gray out automatically when their associated closure is time-inactive',
        },
        {
          type: 'improvement',
          text: 'Official closures marked as "Finished" are completely removed from the map',
        },
        {
          type: 'improvement',
          text: 'Map legend and about page updated with time status information',
        },
      ],
    },
    {
      version: '1.3.1',
      date: '2026-01-19',
      changes: [
        {
          type: 'feature',
          text: 'Vote on official closures - report issues with official data (road open, wrong dates, etc.)',
        },
        {
          type: 'feature',
          text: "Your votes are now highlighted - see which closures you've voted on",
        },
        {
          type: 'feature',
          text: 'Automatic expiry of old user closures after 7 days or when end time passes',
        },
        {
          type: 'improvement',
          text: 'Admins notified when multiple users dispute official closure data',
        },
      ],
    },
    {
      version: '1.3.0',
      date: '2026-01-19',
      changes: [
        {
          type: 'feature',
          text: 'Full offline mode support - use the app without internet',
        },
        { type: 'feature', text: 'Automatic map tile caching for Jersey' },
        {
          type: 'feature',
          text: 'Offline submission queue - reports sync when back online',
        },
        {
          type: 'feature',
          text: 'Submit map now shows existing closures for the selected date range',
        },
        {
          type: 'improvement',
          text: 'Enhanced offline indicators and status messages',
        },
        {
          type: 'improvement',
          text: 'Map now locked to Jersey bounds to prevent navigation outside the island',
        },
        {
          type: 'fix',
          text: 'Fixed iOS offline navigation - "Return to Map" now works reliably when offline',
        },
      ],
    },
    {
      version: '1.2.0',
      date: '2026-01-13',
      changes: [
        { type: 'feature', text: 'Photo uploads for closure reports' },
        {
          type: 'feature',
          text: 'Comment system with reporting functionality',
        },
        {
          type: 'feature',
          text: 'Bus route impact information on official closures',
        },
        {
          type: 'improvement',
          text: 'Improved mobile touch targets for map markers',
        },
      ],
    },

    {
      version: '1.0.0',
      date: '2026-01-12',
      changes: [
        { type: 'feature', text: 'Initial release of roads.je' },
        {
          type: 'feature',
          text: 'Official closure data from States of Jersey',
        },
        { type: 'feature', text: 'User-submitted closure reports' },
        { type: 'feature', text: 'Interactive map with filtering' },
        { type: 'feature', text: 'User accounts and authentication' },
        {
          type: 'feature',
          text: 'Community voting system (confirm, dispute, resolved)',
        },
        { type: 'feature', text: 'Trust score system for user reports' },
        {
          type: 'feature',
          text: 'Reference layers (bus stops, routes, restrictions)',
        },
      ],
    },
  ];

  function getTypeLabel(type: string) {
    switch (type) {
      case 'feature':
        return 'New';
      case 'improvement':
        return 'Improved';
      case 'fix':
        return 'Fixed';
      default:
        return type;
    }
  }
</script>

<SEO metadata={seoData} />

<div class="changelog-page">
  <div class="container">
    <h1>Changelog</h1>
    <p class="subtitle">See what's new in roads.je</p>

    <div class="changelog-list">
      {#each changelog as release}
        <article class="release">
          <header class="release-header">
            <h2 class="version">v{release.version}</h2>
            <time class="date" datetime={release.date}>
              {new Date(release.date).toLocaleDateString('en-GB', {
                day: 'numeric',
                month: 'long',
                year: 'numeric',
              })}
            </time>
          </header>
          <ul class="changes">
            {#each release.changes as change}
              <li class="change">
                <span class="change-type {change.type}"
                  >{getTypeLabel(change.type)}</span
                >
                <span class="change-text">{change.text}</span>
              </li>
            {/each}
          </ul>
        </article>
      {/each}
    </div>
  </div>
</div>

<style>
  .changelog-page {
    padding: 2rem 1rem;
    max-width: 800px;
    margin: 0 auto;
  }

  h1 {
    font-size: 2rem;
    margin: 0 0 0.5rem;
  }

  .subtitle {
    color: var(--color-text-secondary);
    margin: 0 0 2rem;
  }

  .changelog-list {
    display: flex;
    flex-direction: column;
    gap: 2rem;
  }

  .release {
    padding: 1.5rem;
    background: var(--color-bg-secondary);
    border-radius: var(--radius-lg);
    border: 1px solid var(--color-border);
  }

  .release-header {
    display: flex;
    align-items: baseline;
    gap: 1rem;
    margin-bottom: 1rem;
    padding-bottom: 0.75rem;
    border-bottom: 1px solid var(--color-border);
  }

  .version {
    font-size: 1.25rem;
    margin: 0;
    color: var(--color-primary);
  }

  .date {
    font-size: 0.875rem;
    color: var(--color-text-muted);
  }

  .changes {
    list-style: none;
    margin: 0;
    padding: 0;
    display: flex;
    flex-direction: column;
    gap: 0.75rem;
  }

  .change {
    display: flex;
    align-items: flex-start;
    gap: 0.75rem;
  }

  .change-type {
    flex-shrink: 0;
    padding: 0.125rem 0.5rem;
    border-radius: var(--radius-sm);
    font-size: 0.75rem;
    font-weight: 600;
    text-transform: uppercase;
  }

  .change-type.feature {
    background: rgba(34, 197, 94, 0.15);
    color: #16a34a;
  }

  .change-type.improvement {
    background: rgba(59, 130, 246, 0.15);
    color: #2563eb;
  }

  .change-type.fix {
    background: rgba(249, 115, 22, 0.15);
    color: #ea580c;
  }

  .change-text {
    color: var(--color-text-secondary);
    line-height: 1.5;
  }

  @media (max-width: 640px) {
    h1 {
      font-size: 1.5rem;
    }

    .release {
      padding: 1rem;
    }

    .release-header {
      flex-direction: column;
      gap: 0.25rem;
    }

    .change {
      flex-direction: column;
      gap: 0.25rem;
    }
  }
</style>
