import { NgTemplateOutlet } from '@angular/common';
import {
	ChangeDetectionStrategy,
	computed,
	Component,
	inject,
	input,
	linkedSignal,
	resource,
} from '@angular/core';

import { CardComponent, LoaderComponent } from '@shared/components';
import { LibraryModule } from '@shared/modules/library/library.module';
import { LibraryService } from '@shared/modules/library/services/library.service';
import { firstValueFrom, timer, take } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
import { AccessService } from '../../services/access.service';
import { AccessCardComponent } from '../access-card/access-card.component';

@Component({
	selector: 'app-lessons-explorer',
	host: {
		class:
			'p-6 max-w-7xl mx-auto h-full flex flex-col items-center justify-center',
	},
	template: `
		@if (paymentResult === 'success') {
			<p
				class="bg-yellow-100 text-yellow-900 w-full rounded-md px-4 py-2 mb-2 text-sm"
				role="status">
				@if (
					rights.hasValue() &&
					rights.value().enabled &&
					rights.value().fullAccess
				) {
					Votre pass est actif.
				} @else {
					Paiement en cours de confirmation.
				}
				<button class="underline" type="button" (click)="rights.reload()">
					Actualiser mes droits
				</button>
			</p>
		} @else if (paymentResult === 'cancelled') {
			<p class="bg-slate-100 w-full rounded-md px-4 py-2 mb-2 text-sm">
				Paiement annulé. Vos droits restent inchangés.
			</p>
		}
		@if (rights.isLoading()) {
			<app-loader>Vérification de vos droits d'accès.</app-loader>
		} @else if (rights.error()) {
			<app-card title="Accès indisponible">
				<p>Impossible de vérifier vos droits.</p>
				<button class="underline" type="button" (click)="rights.reload()">
					Réessayer
				</button>
			</app-card>
		} @else if (lessons.value(); as lessons) {
			@if (lessons.length && currentCourse(); as currentCourse) {
				<app-progress-bar
					class="rounded-t-xl mat-elevation-z2"
					[currentLessonIndex]="currentLessonIndex()"
					[lessons]="lessons"
					[loading]="loading()"
					[lockedFrom]="lockedFrom()"
					(selectedLesson)="selectLesson($event)" />
				@if (rights.value(); as status) {
					@if (isLocked(currentCourse.order)) {
						<app-access-card [status]="status" (refresh)="rights.reload()" />
					} @else {
						<app-course-viewer
							class="flex-1 w-full"
							[course]="currentCourse"
							(loaded)="loading.set(false)" />
					}
				}
			} @else {
				<ng-container *ngTemplateOutlet="inaccessibleMethod"></ng-container>
			}
		} @else if (loading()) {
			<app-loader>Chargement de la bibliothèque.</app-loader>
		} @else {
			<ng-container *ngTemplateOutlet="inaccessibleMethod"></ng-container>
		}
		<ng-template #inaccessibleMethod>
			<app-card class="mt-7 w-80 text-center" title="Méthode inaccessible">
				<img
					class="w-44"
					alt="Not found"
					src="assets/img/illustrations/poster.png" />
				<p>
					La méthode n'est pas disponible pour le moment, merci de revenir plus
					tard.
				</p>
			</app-card>
		</ng-template>
	`,
	imports: [
		LibraryModule,
		CardComponent,
		LoaderComponent,
		NgTemplateOutlet,
		AccessCardComponent,
	],
	providers: [LibraryService],
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LessonsExplorerComponent {
	readonly currentUserLesson = input.required<number>();

	protected readonly library = inject(LibraryService);
	private readonly access = inject(AccessService);
	protected readonly paymentResult =
		inject(ActivatedRoute).snapshot.queryParamMap.get('payment');
	protected readonly rights = resource({
		loader: () => firstValueFrom(this.access.getStatus()),
	});
	protected readonly lockedFrom = computed(() => {
		const rights = this.rights.hasValue() ? this.rights.value() : null;
		return rights?.enabled && !rights.fullAccess ? rights.freeLessons : null;
	});
	protected isLocked(order: number) {
		const from = this.lockedFrom();
		return from !== null && order >= from;
	}
	protected selectLesson(order: number) {
		this.currentLessonIndex.set(order);
		this.loading.set(false);
	}

	protected readonly currentLessonIndex = linkedSignal(() =>
		this.currentUserLesson()
	);

	protected readonly currentCourse = linkedSignal(() => {
		const lessons = this.lessons.value();
		const index = this.currentLessonIndex();
		const currentCourse = lessons?.find(lesson => lesson.order === index);

		return currentCourse ?? lessons?.[0] ?? null;
	});

	protected readonly lessons = resource({
		loader: async () => await firstValueFrom(this.library.getLibrary()),
	});

	protected readonly loading = linkedSignal(() => this.lessons.isLoading());

	constructor() {
		// The return URL is not proof of payment. Poll the server briefly while
		// Stripe delivers its webhook; after that the refresh button stays visible.
		if (this.paymentResult === 'success') {
			timer(1500, 2000)
				.pipe(take(8), takeUntilDestroyed())
				.subscribe(() => {
					if (
						!this.rights.isLoading() &&
						!(this.rights.hasValue() && this.rights.value().fullAccess)
					) {
						this.rights.reload();
					}
				});
		}
	}
}
