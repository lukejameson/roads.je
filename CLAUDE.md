# Claude Code Guidelines for roads.je

This file contains important context and guidelines for AI assistants working on this codebase.

## Project Overview

roads.je is a Progressive Web App (PWA) for tracking road closures in Jersey. It's built with SvelteKit and uses Svelte 5 runes for reactivity.

---

## ⚠️ CRITICAL: Git Workflow Rules

**NEVER commit changes yourself. The user MUST test locally first.**

When making changes:
1. ✅ Stage files with `git add` if the user requests it
2. ✅ Show what will be committed with `git status`
3. ✅ Prepare commit messages for the user
4. ❌ **NEVER run `git commit`** - the user will commit after testing
5. ❌ **NEVER run `git push`** - the user controls when code is deployed

The user needs to test all changes locally before committing. This is non-negotiable.

---

## Coding Standards & Practices

### Clean Code Principles

#### Naming Conventions
- Use descriptive, meaningful names that reveal intent
- Classes: PascalCase (e.g., `UserAuthentication`)
- Functions/Methods: camelCase (e.g., `calculateTotalPrice`)
- Constants: UPPER_SNAKE_CASE (e.g., `MAX_RETRY_ATTEMPTS`)
- Variables: camelCase, avoid single letters except in loops
- Booleans: Use is/has/can prefix (e.g., `isValid`, `hasPermission`)
- Avoid abbreviations unless universally known (e.g., `url`, `api`)

#### Function Design
- Functions should do ONE thing and do it well
- Keep functions small (ideally < 20 lines)
- Maximum 3 parameters; use objects for more
- Avoid side effects unless explicitly intended
- Return early to reduce nesting
- Use pure functions when possible

#### Code Organization
- Follow the Single Responsibility Principle (SRP)
- Keep related code close together
- Order methods by abstraction level (high-level first)
- Group imports logically (standard library → third-party → local)

### Object-Oriented Programming

#### SOLID Principles
1. **Single Responsibility**: One class, one reason to change
2. **Open/Closed**: Open for extension, closed for modification
3. **Liskov Substitution**: Subtypes must be substitutable for base types
4. **Interface Segregation**: Many specific interfaces > one general
5. **Dependency Inversion**: Depend on abstractions, not concretions

#### Class Design
- Favour composition over inheritance
- Keep classes small and focused
- Encapsulate data (private by default)
- Use interfaces/protocols to define contracts
- Avoid god classes and utility classes
- Implement immutability where appropriate

#### Design Patterns
- Use appropriate patterns (Factory, Strategy, Observer, etc.)
- Don't force patterns where they don't fit
- Prefer simple solutions over complex patterns

### Code Quality

#### DRY (Don't Repeat Yourself)
- Extract duplicate code into functions/classes
- Use configuration files for repeated values
- Create utility functions for common operations

#### Comments & Documentation
- Write self-documenting code first
- Use comments for WHY, not WHAT
- Document complex algorithms and business logic
- Use docstrings for public APIs
- Keep comments up-to-date with code changes
- Use TODO/FIXME/NOTE tags appropriately

#### Error Handling
- Use specific exceptions, not generic ones
- Fail fast and fail loudly
- Don't catch exceptions you can't handle
- Always clean up resources (use context managers/try-finally)
- Log errors with context
- Provide meaningful error messages to users

### Code Structure

#### File Organization
- One class per file (with exceptions)
- Logical folder structure by feature/domain
- Keep files under 300 lines
- Use index files for clean exports

#### Dependencies
- Minimize dependencies between modules
- Use dependency injection
- Avoid circular dependencies
- Keep the dependency tree shallow

#### Magic Numbers & Strings
- Extract to named constants
- Use enums for related constants
- Configuration should be external

### Testing

#### Test Coverage
- Write tests for all public APIs
- Aim for meaningful coverage, not 100%
- Test edge cases and error conditions
- Follow AAA pattern (Arrange, Act, Assert)

#### Test Quality
- Tests should be independent and isolated
- Use descriptive test names
- One assertion per test (when practical)
- Mock external dependencies
- Keep tests fast

### Security

#### Best Practices
- Never hardcode credentials or secrets
- Validate and sanitize all inputs
- Use parameterized queries (prevent SQL injection)
- Implement proper authentication and authorization
- Follow principle of least privilege
- Keep dependencies updated

### Performance

#### Optimization Rules
- Optimize only after profiling
- Avoid premature optimization
- Consider time and space complexity
- Use appropriate data structures
- Cache expensive operations when sensible
- Lazy load when appropriate

### Language-Specific

#### JavaScript/TypeScript
- Use `const` by default, `let` when necessary, never `var`
- Use async/await over callbacks
- Prefer TypeScript strict mode
- Use optional chaining and nullish coalescing
- Destructure when appropriate

#### Other Languages
- Follow official style guides
- Use language-specific idioms
- Leverage language features appropriately

### Code Review Checklist

Before suggesting code, ensure:
- [ ] Code is readable and self-documenting
- [ ] Functions/classes have single responsibilities
- [ ] No code duplication
- [ ] Proper error handling
- [ ] Security considerations addressed
- [ ] Performance is reasonable
- [ ] Tests would be straightforward to write
- [ ] Follows language conventions
- [ ] Dependencies are minimal and justified

### General Philosophy

- **Readability > Cleverness**: Code is read more than written
- **Simplicity > Complexity**: Simple solutions are easier to maintain
- **Explicit > Implicit**: Make intentions clear
- **Consistency**: Follow existing patterns in the codebase
- **Pragmatism**: Balance idealism with practical constraints

When in doubt, favour code that is:
1. Easy to understand
2. Easy to modify
3. Easy to test
4. Hard to use incorrectly

---

## ⚠️ CRITICAL: Mobile-First Development

**This is a mobile-first application. 80-90% of users access roads.je on mobile devices.**

**ALL changes and features MUST be designed and implemented with mobile as the primary target.** Desktop is secondary. When building any feature, ask yourself: "How does this work on a phone?" before considering desktop.

### Non-Negotiable Mobile Requirements

1. **Design mobile first, always**: Start with the mobile layout. Desktop enhancements come later.
2. **Touch targets**: Minimum 44x44px for ALL interactive elements - no exceptions
3. **Test on mobile**: Every feature must be tested on actual mobile devices or accurate emulators before it's considered complete
4. **Performance matters**: Mobile users often have slower connections. Keep bundles small, lazy load when possible.

### Mobile-Specific Considerations

- **Viewport**: Account for `safe-area-inset-*` on notched devices (iPhone X+)
- **Keyboard**: Forms must work well with on-screen keyboards
- **Full height**: Use `100dvh` instead of `100vh` for full-height layouts
- **Touch gestures**: Support swipe-to-dismiss and other touch patterns where appropriate

### Responsive Breakpoints

```css
/* Mobile-first: base styles are for mobile */
.component {
  /* Mobile styles (default) */
}

/* Tablet and up */
@media (min-width: 768px) {
  .component {
    /* Tablet/desktop enhancements */
  }
}
```

### Common Mobile Patterns in This Codebase

- **Filter panel**: Collapses to bottom sheet on mobile (`/src/lib/components/FilterPanel.svelte`)
- **Popups**: Slide up from bottom on mobile instead of centered modal
- **FAB buttons**: Positioned with safe area insets (`bottom: calc(7rem + env(safe-area-inset-bottom))`)
- **Touch gestures**: Swipe to dismiss where appropriate

---

## Critical: Offline-First Architecture

This application supports offline functionality. **All new features must be offline-compatible.**

### Offline Module Location
- `/src/lib/offline/` - Core offline infrastructure
- `/src/lib/offline/index.ts` - Main exports and initialization
- `/src/lib/offline/db.ts` - IndexedDB wrapper
- `/src/lib/offline/syncQueue.ts` - Submission queue for offline operations
- `/src/lib/offline/networkStatus.ts` - Online/offline detection stores
- `/static/service-worker.js` - Service worker with caching strategies

### When Adding New Features

1. **API Calls**: Any new API call that modifies data (POST, PUT, DELETE, PATCH) must:
   - Check `checkOnline()` from `$lib/offline` before making the request
   - If offline, use `enqueueSubmission()` to queue the operation
   - Return an appropriate offline result to the UI
   - Example pattern in `/src/lib/api.ts` - see `submitClosure()` function

2. **Data Display**: Features that display server data should:
   - Cache data to IndexedDB when online (see `cacheClosures()`)
   - Load from cache when offline (see `getAllCachedClosures()`)
   - Show a "cached data" indicator when displaying stale data

3. **Service Worker**: Update `/static/service-worker.js` if adding new:
   - **Routes**: Add to `APP_ROUTES` array so they work offline without prior visit
   - API endpoints that need specific caching strategies
   - Static assets that should be pre-cached
   - Remember to bump `CACHE_VERSION` after changes

4. **User Feedback**: Always inform users about offline status:
   - Use the `isOnline` store to conditionally show/hide features
   - Show toast notifications for queued operations
   - Disable features that can't work offline with clear messaging

### Route Pre-Caching

All static app routes are pre-cached on service worker install, so users can navigate to them offline even without visiting first. Dynamic routes (like `/closure/[id]`) are cached on first visit.

**Pre-cached routes** (defined in `APP_ROUTES` in service-worker.js):
- `/`, `/about`, `/account`, `/contact`, `/how-to`
- `/login`, `/register`, `/forgot-password`, `/reset-password`, `/verify`
- `/submit`, `/submit/quick`, `/submit/signup`, `/terms`

**When adding a new route**: Add it to the `APP_ROUTES` array in `/static/service-worker.js` and bump `CACHE_VERSION`.

### Map Tile Pre-Caching

Map tiles for Jersey (zoom levels 11-14) are automatically pre-cached in the background when:
- User is online
- Browser is idle (uses `requestIdleCallback`)
- Tiles aren't already cached (>80% threshold)

**Files:**
- `/src/lib/offline/tileCache.ts` - Tile caching utilities
- `/src/lib/offline/index.ts` - `startTilePrecaching()` function

**Manual tile caching** can be triggered by calling:
```typescript
import { precacheJerseyTiles } from '$lib/offline';
await precacheJerseyTiles(mapboxToken, 'mapbox/streets-v12', 11, 14, onProgress);
```

### Current Offline Support Status

| Feature | Offline Support | Notes |
|---------|----------------|-------|
| View closures | Yes | Cached in IndexedDB |
| View map | Yes | Tiles auto-cached for Jersey (zoom 11-14) |
| Submit closure | Yes | Queued for sync |
| Vote on closures | Yes | Queued for sync |
| Comments (post/delete/report) | Yes | Queued for sync, view disabled offline |
| Photo upload | Yes | Queued for sync |
| Photo deletion | Yes | Queued for sync, optimistic UI update |
| Contact form | Yes | Queued for sync |
| Admin operations | Warning only | Shows offline banner, no queueing |

### Common Pitfalls

1. **Svelte 5 Proxy Objects**: IndexedDB cannot clone Svelte 5 reactive proxies. Always use `JSON.parse(JSON.stringify(data))` before storing in IndexedDB.

2. **Effect Loops**: When using `$effect` with async operations that update state, use `untrack()` to prevent infinite loops.

3. **Service Worker Updates**: After modifying the service worker, users need to refresh twice or clear the service worker to get updates. Bump the `CACHE_VERSION` constant.

---

## Tech Stack Notes

### Svelte 5 Runes
- Use `$state()` for reactive state
- Use `$derived()` for computed values
- Use `$effect()` for side effects
- Use `untrack()` to read values without creating dependencies

### API Pattern
- All API functions are in `/src/lib/api.ts`
- Use `fetchJson()` helper for type-safe requests
- Check `isOfflineResult()` to handle offline responses in components

### Styling
- Global CSS variables in `/src/app.css`
- Component-scoped styles in `<style>` blocks
- Mobile-first responsive design: base styles for mobile, `@media (min-width: 768px)` for desktop enhancements

## Testing Offline Features

See `/OFFLINE_TESTING.md` for comprehensive testing guide.

Quick test:
1. Open DevTools > Network tab
2. Select "Offline" from throttling dropdown
3. Verify feature gracefully handles offline state

## File Structure

```
src/
├── lib/
│   ├── api.ts              # API functions (add offline support here)
│   ├── offline/            # Offline infrastructure
│   ├── components/         # Reusable components
│   ├── types.ts            # TypeScript types
│   └── utils/              # Utility functions
├── routes/
│   ├── +layout.svelte      # Root layout (initializes offline module)
│   ├── +page.svelte        # Home/map page
│   ├── submit/             # Report submission pages
│   ├── admin/              # Admin panel
│   └── ...
└── app.css                 # Global styles
```

## Documentation Sync Requirements

When making changes to core features, ensure the following documentation stays in sync:

### About Page (`/src/routes/about/+page.svelte`)

The about page serves as user documentation and must be updated when changing:

| Change Type | About Page Section to Update |
|------------|------------------------------|
| New closure type | "Closure Types" section + type badge styles |
| New severity level | "Severity Levels" section + severity badge styles |
| Trust score algorithm changes | "Trust Score System" section |
| New map line types | "Map Legend > Official Road Line Types" section |
| New features | "How It Works" section |
| Voting behavior changes | "Community Voting" section |

**Important:** The about page has its own CSS for type/severity badges that mirrors the app styles. When adding new types, update both:
- Badge classes (e.g., `.type-badge.new_type { background: #color; }`)
- Line sample styles if adding new official road types

### Map Legend (`/src/lib/components/MapLegend.svelte`)

The map legend must be updated when changing:

| Change Type | What to Update |
|------------|----------------|
| New closure type | Automatically handled via `CLOSURE_TYPE_LABELS` from types.ts |
| New severity level | Automatically handled via `SEVERITY_LABELS` from types.ts |
| New official road line type | Add new `.legend-item` in "Official Road Line Types" section |
| New reference layer | Add conditional item in "Reference Layers" section |
| Line style changes | Update corresponding `.line-sample-*` CSS class |

**Note:** Closure types and severity levels are rendered dynamically from `/src/lib/types.ts`:
- `CLOSURE_TYPE_LABELS` / `CLOSURE_TYPE_COLORS`
- `SEVERITY_LABELS` / `SEVERITY_COLORS`

When adding new types, update `types.ts` and the legend will automatically include them.

### Checklist for Type/Feature Changes

When adding a new closure type:
1. Add to `ClosureType` union in `/src/lib/types.ts`
2. Add label to `CLOSURE_TYPE_LABELS`
3. Add color to `CLOSURE_TYPE_COLORS`
4. Add CSS variable in `/src/app.css` (e.g., `--type-new-type`)
5. Update about page "Closure Types" section with description
6. Update about page CSS with `.type-badge.new_type` style

When adding a new official road line type:
1. Add to MapView.svelte layer rendering
2. Add to MapLegend.svelte "Official Road Line Types" section
3. Add to about page "Map Legend > Official Road Line Types" section
4. Create any needed `.line-sample-*` CSS classes in both files

## Before Committing

1. **Test on mobile first** - Use device emulation or real device to verify the feature works well on phones
2. Test the feature both online and offline
3. Ensure no console errors related to IndexedDB or service worker
4. Verify touch targets are at least 44x44px
5. Check that the offline indicator badge works correctly
6. If changing types/features, verify about page and legend are updated
