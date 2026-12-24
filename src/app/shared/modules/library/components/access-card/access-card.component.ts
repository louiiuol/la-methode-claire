import { CurrencyPipe, DatePipe } from '@angular/common';
import {
	ChangeDetectionStrategy,
	Component,
	input,
	inject,
	signal,
	output,
} from '@angular/core';
import { MatIcon } from '@angular/material/icon';
import { firstValueFrom } from 'rxjs';
import { AccessService, AccessStatus } from '../../services/access.service';

@Component({
	selector: 'app-access-card',
	imports: [CurrencyPipe, DatePipe, MatIcon],
	changeDetection: ChangeDetectionStrategy.OnPush,
	host: {
		class:
			'flex w-full flex-1 items-center justify-center p-6 bg-white rounded-b-xl',
	},
	template: `
		<section
			class="w-full max-w-lg flex flex-col gap-5 rounded-xl border border-slate-200 p-6 sm:p-8 text-center">
			@if (status().testMode) {
				<span
					class="self-center bg-yellow-100 text-yellow-900 rounded-full text-xs font-medium px-3 py-1">
					Mode test · Aucun paiement réel
				</span>
			}
			@if (!status().enabled) {
				<h2 class="text-xl font-medium text-primary">
					Paiement en ligne non disponible
				</h2>
				<p>Votre accès actuel reste inchangé.</p>
			} @else if (status().fullAccess) {
				<mat-icon class="self-center text-primary">check_circle</mat-icon>
				<h2 class="text-2xl font-medium text-primary">
					Vous avez accès à toute la méthode
				</h2>
				@if (status().expiresAt; as date) {
					<p>Pass valable jusqu'au {{ date | date: 'd MMMM y' }}.</p>
				}
			} @else {
				<mat-icon class="self-center text-primary">lock</mat-icon>
				<h2 class="text-2xl font-medium text-primary">
					Débloquez La Méthode Claire
				</h2>
				<p class="text-slate-600">
					Les {{ status().freeLessons }} premières leçons restent gratuites.
					Accédez à toute la bibliothèque, aux PDF et aux affiches.
				</p>
				<p class="text-3xl font-semibold text-primary">
					{{ status().priceCents / 100 | currency: 'EUR' : 'symbol' : '1.0-2' }}
					<span class="text-sm font-normal text-slate-600">
						/ {{ status().accessMonths }} mois</span
					>
				</p>
				<p class="text-sm text-slate-600">
					Paiement unique, sans renouvellement automatique.
				</p>
				<button
					class="rounded-md bg-primary text-white px-4 py-3 disabled:opacity-50"
					type="button"
					[disabled]="busy()"
					(click)="pay()">
					{{ busy() ? 'Ouverture de Stripe…' : 'Débloquer la méthode' }}
				</button>
				@if (error()) {
					<p class="text-red-700 text-sm" role="alert">{{ error() }}</p>
				}
			}
			<button
				class="text-sm underline text-primary"
				type="button"
				(click)="refresh.emit()">
				Actualiser mes droits
			</button>
		</section>
	`,
})
export class AccessCardComponent {
	readonly status = input.required<AccessStatus>();
	readonly refresh = output<void>();
	protected readonly busy = signal(false);
	protected readonly error = signal('');
	private readonly access = inject(AccessService);

	protected async pay() {
		if (
			this.busy() ||
			!this.status().enabled ||
			this.status().fullAccess ||
			!this.status().testMode
		)
			return;
		this.busy.set(true);
		this.error.set('');
		try {
			const url = await firstValueFrom(this.access.checkout());
			window.location.assign(url);
		} catch {
			this.error.set(
				"Impossible d'ouvrir le paiement de test. Actualisez vos droits ou réessayez."
			);
		} finally {
			this.busy.set(false);
		}
	}
}
