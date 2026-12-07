import { Component, OnInit } from '@angular/core'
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
import { TabService } from '../../../modules/base/services/tab.service'
import { ConfirmationService } from '../../../modules/base/services/confirmation.service'
import { HandlerService } from '../../../modules/base/services/handler.service'
import {
    InstansiService,
    InstansiUsage,
} from '../../../modules/maintenance/services/instansi.service'
import { InstasiAddComponent } from '../instasi-add/instasi-add.component'
import { InstasiUpdateComponent } from '../instasi-update/instasi-update.component'

@Component({
    selector: 'app-instansi-list',
    standalone: true,
    imports: [
        PagableComponent,
        CommonModule,
        ModalComponent,
        InstasiAddComponent,
        InstasiUpdateComponent,
    ],
    templateUrl: './instansi-list.component.html',
    styleUrl: './instansi-list.component.scss',
})
export class InstansiListComponent implements OnInit {
    pagable: Pagable
    tab$ = new BehaviorSubject<number | null>(0)
    refreshToggle: boolean = false
    isModalOpen$ = new BehaviorSubject<boolean>(false)
    selectedInstansiId: string = ''

    constructor(
        private router: Router,
        private tabService: TabService,
        private instansiService: InstansiService,
        private confirmationService: ConfirmationService,
        private handlerService: HandlerService,
    ) {}

    ngOnInit(): void {
        this.handlePagable()
        this.handleTabService()
    }

    handleTabService() {
        if (this.tabService.getTabsLength() > 0) {
            this.tabService.clearTabs()
        }
        this.tabService
            .addTab({
                label: 'Daftar Instansi',
                isActive: true,
                icon: 'mdi-list-box',
                onClick: () => this.handleTabChange(0),
            })
            .addTab({
                label: 'Tambah Instansi',
                icon: 'mdi-plus-circle',
                onClick: () => this.handleTabChange(1),
            })
    }

    handleTabChange(tab: number) {
        this.tab$.next(tab)
        this.tabService.changeTabActive(tab)
        if (tab === 0) this.refreshToggle = !this.refreshToggle
    }

    handlePagable() {
        this.pagable = new PagableBuilder('/api/v1/instansi/search')
            .addPrimaryColumn(new PrimaryColumnBuilder('Nama', 'name').build())
            .addActionColumn(
                new ActionColumnBuilder()
                    .setAction((instansi: any) => {
                        this.router.navigate([`/maintenance/instansi/${instansi.id}`])
                    }, 'info')
                    .withIcon('detail')
                    .build(),
            )
            .addActionColumn(
                new ActionColumnBuilder()
                    .setAction((instansi: any) => {
                        this.openEditModal(instansi.id)
                    }, 'primary')
                    .withIcon('update')
                    .build(),
            )
            .addActionColumn(
                new ActionColumnBuilder()
                    .setAction((instansi: any) => {
                        this.handleDelete(instansi)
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
        this.selectedInstansiId = id
        this.isModalOpen$.next(true)
    }

    toggleModal() {
        this.isModalOpen$.next(!this.isModalOpen$.value)
    }

    handleEditComplete() {
        this.isModalOpen$.next(false)
        this.refreshToggle = !this.refreshToggle
    }

    handleDelete(instansi: { id: string; name: string }) {
        this.instansiService.findUsage(instansi.id).subscribe((usage) => {
            if (!usage.canDelete) {
                this.handlerService.handleAlert(
                    'Warning',
                    `Instansi "${instansi.name}" tidak dapat dihapus karena masih memiliki ${this.describeUsage(usage)}.`,
                    8000,
                )
                return
            }

            this.confirmationService
                .open(
                    false,
                    'Hapus Instansi?',
                    `Instansi "${instansi.name}" akan dihapus dan tidak lagi tampil pada daftar maupun pilihan instansi.`,
                    undefined,
                    'Hapus',
                )
                .subscribe((result) => {
                    if (!result.confirmed) return
                    this.instansiService.delete(instansi.id).subscribe(() => {
                        this.handlerService.handleAlert('Success', 'Instansi berhasil dihapus')
                        this.refreshToggle = !this.refreshToggle
                    })
                })
        })
    }

    private describeUsage(usage: InstansiUsage): string {
        const parts: string[] = []
        if (usage.unitKerja > 0) parts.push(`${usage.unitKerja} unit kerja`)
        if (usage.userInstansi > 0) parts.push(`${usage.userInstansi} user instansi`)
        if (usage.pesertaUkom > 0) parts.push(`${usage.pesertaUkom} data peserta UKom`)
        return parts.join(', ')
    }
}
