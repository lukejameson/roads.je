<script lang="ts">
	import { formatDate } from '$lib/utils/formatters';
	import type { PageData } from '../$types';

	interface Props {
		users: PageData['users'];
		userFilter: string;
		onUpdateUserRole: (userId: string, role: 'user' | 'admin') => void;
		onToggleUserBan: (userId: string, currentlyBanned: boolean) => void;
		onUserFilterChange: (filter: string) => void;
	}

	let { users, userFilter, onUpdateUserRole, onToggleUserBan, onUserFilterChange }: Props = $props();

	let filteredUsers = $derived(
		userFilter
			? users.filter(u =>
				u.email.toLowerCase().includes(userFilter.toLowerCase()) ||
				(u.username && u.username.toLowerCase().includes(userFilter.toLowerCase()))
			)
			: users
	);
</script>

<div class="users-section">
	<div class="toolbar">
		<input
			type="text"
			class="input search-input"
			placeholder="Search users..."
			value={userFilter}
			oninput={(e) => onUserFilterChange(e.currentTarget.value)}
		/>
	</div>

	<!-- Mobile Card View -->
	<div class="mobile-cards">
		{#each filteredUsers as user}
			<div class="card">
				<div class="card-header">
					<div class="card-title-group">
						<span class="card-title">{user.email}</span>
						{#if user.username}
							<span class="card-subtitle">@{user.username}</span>
						{/if}
					</div>
					<span class="badge badge-role-{user.role}">{user.role}</span>
				</div>
				<div class="card-body">
					<div class="card-meta">
						{#if user.bannedAt}
							<span class="banned-badge">Banned</span>
						{:else if user.emailVerified}
							<span class="verified-badge">Verified</span>
						{:else}
							<span class="unverified-badge">Unverified</span>
						{/if}
						<span class="card-rep">Rep: {user.reputationScore}</span>
					</div>
					<div class="card-info">
						<span class="card-date">Joined: {formatDate(user.createdAt)}</span>
						<span class="card-date">Last login: {formatDate(user.lastLogin)}</span>
					</div>
				</div>
				<div class="card-actions">
					{#if user.role === 'user'}
						<button
							class="btn btn-sm btn-secondary"
							onclick={() => onUpdateUserRole(user.id, 'admin')}
						>
							Make Admin
						</button>
					{:else}
						<button
							class="btn btn-sm btn-secondary"
							onclick={() => onUpdateUserRole(user.id, 'user')}
						>
							Remove Admin
						</button>
					{/if}
					{#if user.bannedAt}
						<button
							class="btn btn-sm btn-success"
							onclick={() => onToggleUserBan(user.id, true)}
						>
							Unban
						</button>
					{:else}
						<button
							class="btn btn-sm btn-delete"
							onclick={() => onToggleUserBan(user.id, false)}
						>
							Ban
						</button>
					{/if}
				</div>
			</div>
		{/each}
		{#if filteredUsers.length === 0}
			<p class="empty-state">No users found.</p>
		{/if}
	</div>

	<!-- Desktop Table View -->
	<div class="desktop-table">
		<div class="table-wrapper">
			<table class="data-table">
				<thead>
					<tr>
						<th>Email</th>
						<th>Username</th>
						<th>Role</th>
						<th>Reputation</th>
						<th>Verified</th>
						<th>Joined</th>
						<th>Last Login</th>
						<th>Actions</th>
					</tr>
				</thead>
				<tbody>
					{#each filteredUsers as user}
						<tr>
							<td>{user.email}</td>
							<td>{user.username || '-'}</td>
							<td>
								<span class="badge badge-role-{user.role}">
									{user.role}
								</span>
							</td>
							<td>{user.reputationScore}</td>
							<td>
								{#if user.bannedAt}
									<span class="banned-badge">Banned</span>
								{:else if user.emailVerified}
									<span class="verified-badge">Verified</span>
								{:else}
									<span class="unverified-badge">Unverified</span>
								{/if}
							</td>
							<td class="date-cell">{formatDate(user.createdAt)}</td>
							<td class="date-cell">{formatDate(user.lastLogin)}</td>
							<td>
								<div class="action-buttons">
									{#if user.role === 'user'}
										<button
											class="btn btn-sm btn-secondary"
											onclick={() => onUpdateUserRole(user.id, 'admin')}
										>
											Make Admin
										</button>
									{:else}
										<button
											class="btn btn-sm btn-secondary"
											onclick={() => onUpdateUserRole(user.id, 'user')}
										>
											Remove Admin
										</button>
									{/if}
									{#if user.bannedAt}
										<button
											class="btn btn-sm btn-success"
											onclick={() => onToggleUserBan(user.id, true)}
										>
											Unban
										</button>
									{:else}
										<button
											class="btn btn-sm btn-delete"
											onclick={() => onToggleUserBan(user.id, false)}
										>
											Ban
										</button>
									{/if}
								</div>
							</td>
						</tr>
					{/each}
				</tbody>
			</table>
			{#if filteredUsers.length === 0}
				<p class="empty-state">No users found.</p>
			{/if}
		</div>
	</div>
</div>

<style>
	.users-section {
		display: flex;
		flex-direction: column;
		gap: 1rem;
		overflow-x: hidden;
		width: 100%;
	}

	.toolbar {
		margin-bottom: 1rem;
	}

	.search-input {
		max-width: 400px;
	}

	.table-wrapper {
		overflow-x: auto;
		background: var(--color-bg);
		border: 1px solid var(--color-border);
		border-radius: var(--radius-lg);
	}

	.data-table {
		width: 100%;
		border-collapse: collapse;
	}

	.data-table th,
	.data-table td {
		padding: 0.75rem 1rem;
		text-align: left;
		border-bottom: 1px solid var(--color-border);
	}

	.data-table th {
		font-size: 0.75rem;
		font-weight: 600;
		text-transform: uppercase;
		color: var(--color-text-secondary);
		background: var(--color-bg-secondary);
	}

	.data-table tr:last-child td {
		border-bottom: none;
	}

	.badge {
		display: inline-block;
		padding: 0.125rem 0.375rem;
		font-size: 0.625rem;
		font-weight: 500;
		border-radius: var(--radius-sm);
		text-transform: uppercase;
	}

	.badge-role-admin { background: #f97316; color: white; }
	.badge-role-user { background: var(--color-bg-tertiary); color: var(--color-text); }

	.verified-badge {
		color: var(--color-success);
		font-size: 0.875rem;
	}

	.unverified-badge {
		color: var(--color-text-muted);
		font-size: 0.875rem;
	}

	.banned-badge {
		color: var(--color-danger);
		font-size: 0.875rem;
		font-weight: 600;
	}

	.date-cell {
		font-size: 0.875rem;
		color: var(--color-text-secondary);
		white-space: nowrap;
	}

	.action-buttons {
		display: flex;
		gap: 0.5rem;
		flex-wrap: wrap;
	}

	.empty-state {
		padding: 2rem;
		text-align: center;
		color: var(--color-text-secondary);
	}

	.mobile-cards {
		display: flex;
		flex-direction: column;
		gap: 0.75rem;
	}

	.desktop-table {
		display: none;
	}

	.card {
		background: var(--color-bg);
		border: 1px solid var(--color-border);
		border-radius: var(--radius-lg);
		overflow: hidden;
	}

	.card-header {
		display: flex;
		align-items: center;
		gap: 0.75rem;
		padding: 0.875rem 1rem;
		background: var(--color-bg-secondary);
		border-bottom: 1px solid var(--color-border);
	}

	.card-title-group {
		flex: 1;
		min-width: 0;
		display: flex;
		flex-direction: column;
		gap: 0.125rem;
	}

	.card-title {
		font-weight: 600;
		font-size: 0.9375rem;
		color: var(--color-text);
		min-width: 0;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		display: block;
		word-break: break-all;
	}

	.card-subtitle {
		font-size: 0.75rem;
		color: var(--color-text-muted);
	}

	.card-body {
		padding: 0.875rem 1rem;
		display: flex;
		flex-direction: column;
		gap: 0.5rem;
	}

	.card-meta {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		flex-wrap: wrap;
	}

	.card-info {
		display: flex;
		flex-direction: column;
		gap: 0.25rem;
	}

	.card-date {
		font-size: 0.75rem;
		color: var(--color-text-muted);
	}

	.card-rep {
		font-size: 0.75rem;
		color: var(--color-text-secondary);
		font-weight: 500;
	}

	.card-actions {
		display: flex;
		gap: 0.5rem;
		padding: 0.875rem 1rem;
		background: var(--color-bg-secondary);
		border-top: 1px solid var(--color-border);
		flex-wrap: wrap;
	}

	.card-actions .btn {
		flex: 1;
		min-width: 0;
		padding: 0.625rem 0.75rem;
		font-size: 0.8125rem;
		white-space: nowrap;
	}

	@media (min-width: 481px) and (max-width: 768px) {
		.card-actions .btn {
			flex: 1 1 auto;
			white-space: normal;
			line-height: 1.3;
		}
	}

	.btn-delete {
		background: #dc2626;
		color: white;
	}

	.btn-delete:hover {
		background: #b91c1c;
	}

	@media (min-width: 769px) {
		.mobile-cards {
			display: none;
		}

		.desktop-table {
			display: block;
		}
	}

	@media (max-width: 480px) {
		.search-input {
			max-width: 100%;
			min-height: 44px;
		}

		.card-header {
			padding: 0.75rem;
		}

		.card-body {
			padding: 0.75rem;
		}

		.card-actions {
			padding: 0.75rem;
			gap: 0.5rem;
		}

		.card-actions .btn {
			flex: 1 1 auto;
			min-width: calc(50% - 0.25rem);
			max-width: 100%;
			padding: 0.625rem 0.5rem;
			font-size: 0.75rem;
			min-height: 44px;
			white-space: normal;
			line-height: 1.2;
		}
	}
</style>
