import {
	ChangeDetectionStrategy,
	Component,
	inject,
	resource,
} from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { AccessCardComponent } from '@shared/modules/library/components/access-card/access-card.component';
import { AccessService } from '@shared/modules/library/services/access.service';
import { LoaderComponent } from '@shared/components';

@Component({
	selector: 'app-subscription',
	imports: [AccessCardComponent, LoaderComponent],
	changeDetection: ChangeDetectionStrategy.OnPush,
	host: { class: 'page flex items-center justify-center p-6' },
	template: `
		@if (status.isLoading()) {
			<app-loader>Vérification de votre accès.</app-loader>
		} @else if (status.error()) {
			<p role="alert">Impossible de vérifier votre accès.</p>
			<button class="underline" type="button" (click)="status.reload()">
				Réessayer
			</button>
		} @else if (status.value(); as rights) {
			<app-access-card [status]="rights" (refresh)="status.reload()" />
		}
	`,
})
export class SubscriptionPage {
	private readonly access = inject(AccessService);
	protected readonly status = resource({
		loader: () => firstValueFrom(this.access.getStatus()),
	});
}
