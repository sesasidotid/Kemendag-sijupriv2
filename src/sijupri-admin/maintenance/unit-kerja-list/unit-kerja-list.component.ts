import { Component } from '@angular/core'
import { CommonModule } from '@angular/common'
import { Router } from '@angular/router'
import { BehaviorSubject } from 'rxjs'
import { PagableComponent } from '../../../modules/base/components/pagable/pagable.component'
import { ModalComponent } from '../../../modules/base/components/modal/modal.component'
import { Pagable } from '../../../modules/base/commons/pagable/pagable'
import {
    ActionColumnBuilder,
    PagableBuilder,
    PageFilterBuilder,
    PrimaryColumnBuilder,
} from '../../../modules/base/commons/pagable/pagable-builder'
import { ConfirmationService } from '../../../modules/base/services/confirmation.service'
import { HandlerService } from '../../../modules/base/services/handler.service'
import {
    UnitKerjaService,
    UnitKerjaUsage,
} from '../../../modules/maintenance/services/unit-kerja.service'
// Form edit dipakai bersama dengan role instansi: instansi tidak dapat diubah dari form ini.
import { UnitKerjaUpdateComponent } from '../../../sijupri-instansi/maintenance/unit-kerja-update/unit-kerja-update.component'

@Component({
    selector: 'app-unit-kerja-list',
    standalone: true,
    imports: [
        PagableComponent,
        ModalComponent,
        UnitKerjaUpdateComponent,
        CommonModule,
    ],
    templateUrl: './unit-kerja-list.component.html',
    styleUrl: './unit-kerja-list.component.scss',
})
export class UnitKerjaListComponent {
    pagable: Pagable
    refresh: boolean = false
    isModalOpen$ = new BehaviorSubject<boolean>(false)
    selectedUnitKerjaId: string = ''

    constructor(
        private router: Router,
        private unitKerjaService: UnitKerjaService,
        private confirmationService: ConfirmationService,
        private handlerService: HandlerService,
    ) {}

    ngOnInit() {
        this.handlePagable()
    }

    handlePagable() {
        this.pagable = new PagableBuilder('/api/v1/unit_kerja/search')
            .addPrimaryColumn(new PrimaryColumnBuilder('Nama', 'name').build())
            .addPrimaryColumn(
                new PrimaryColumnBuilder('Instansi', 'instansi|name').build(),
            )
            .addActionColumn(
                new ActionColumnBuilder()
                    .setAction((unitKerja: any) => {
                        this.router.navigate([
                            `/maintenance/unit-kerja/${unitKerja.id}`,
                        ])
                    }, 'info')
                    .withIcon('detail')
                    .build(),
            )
            .addActionColumn(
                new ActionColumnBuilder()
                    .setAction((unitKerja: any) => {
                        this.openEditModal(unitKerja.id)
                    }, 'primary')
                    .withIcon('update')
                    .build(),
            )
            .addActionColumn(
                new ActionColumnBuilder()
                    .setAction((unitKerja: any) => {
                        this.handleDelete(unitKerja)
                    }, 'danger')
                    .withIcon('danger')
                    .build(),
            )
            .addFilter(
                new PageFilterBuilder('like')
                    .setProperty('name')
                    .withField('Nama', 'text')
                    .build(),
            )
            .withQueryParams()
            .build()
    }

    openEditModal(id: string) {
        this.selectedUnitKerjaId = id
        this.isModalOpen$.next(true)
    }

    toggleModal() {
        this.isModalOpen$.next(!this.isModalOpen$.value)
    }

    handleEditComplete() {
        this.isModalOpen$.next(false)
        this.refresh = !this.refresh
    }

    handleDelete(unitKerja: { id: string; name: string }) {
        this.unitKerjaService.findUsage(unitKerja.id).subscribe({
            next: (usage) => {
                if (!usage.canDelete) {
                    this.handlerService.handleAlert(
                        'Warning',
                        `Unit kerja "${unitKerja.name}" tidak dapat dihapus karena masih memiliki ${this.describeUsage(usage)}. Pindahkan atau selesaikan data tersebut terlebih dahulu.`,
                        8000,
                    )
                    return
                }

                this.confirmationService
                    .open(
                        false,
                        'Hapus Unit Kerja?',
                        `Unit kerja "${unitKerja.name}" akan dihapus dan tidak lagi tampil pada daftar maupun pilihan unit kerja.`,
                        undefined,
                        'Hapus',
                    )
                    .subscribe((result) => {
                        if (!result.confirmed) return
                        this.unitKerjaService.delete(unitKerja.id).subscribe({
                            next: () => {
                                this.handlerService.handleAlert(
                                    'Success',
                                    'Unit kerja berhasil dihapus',
                                )
                                this.refresh = !this.refresh
                            },
                        })
                    })
            },
        })
    }

    private describeUsage(usage: UnitKerjaUsage): string {
        const parts: string[] = []
        if (usage.jf > 0) parts.push(`${usage.jf} JF`)
        if (usage.userUnitKerja > 0)
            parts.push(`${usage.userUnitKerja} user unit kerja`)
        if (usage.formasi > 0) parts.push(`${usage.formasi} data formasi`)
        usage.pendingTaskList?.forEach((task) =>
            parts.push(`${task.total} task ${task.label} yang masih pending`),
        )
        return parts.join(', ')
    }
}
