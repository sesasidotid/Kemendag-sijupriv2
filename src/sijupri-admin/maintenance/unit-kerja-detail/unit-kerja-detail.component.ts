import { Component, Input, OnInit } from '@angular/core'
import { CommonModule } from '@angular/common'
import { ActivatedRoute, Router } from '@angular/router'
import { BehaviorSubject, forkJoin, of } from 'rxjs'
import { catchError, map } from 'rxjs/operators'
import { UnitKerja } from '../../../modules/maintenance/models/unit-kerja.model'
import { Instansi } from '../../../modules/maintenance/models/instansi.model'
import { ApiService } from '../../../modules/base/services/api.service'
import { HandlerService } from '../../../modules/base/services/handler.service'
import { MapComponent } from '../../../modules/map-leaflet/components/map/map.component'
import { PagableComponent } from '../../../modules/base/components/pagable/pagable.component'
import { Pagable } from '../../../modules/base/commons/pagable/pagable'
import {
    ActionColumnBuilder,
    PagableBuilder,
    PageFilterBuilder,
    PrimaryColumnBuilder,
} from '../../../modules/base/commons/pagable/pagable-builder'

type DetailTab = 'user-unit-kerja' | 'jf'

@Component({
    selector: 'app-unit-kerja-detail',
    standalone: true,
    imports: [CommonModule, MapComponent, PagableComponent],
    templateUrl: './unit-kerja-detail.component.html',
    styleUrl: './unit-kerja-detail.component.scss',
})
export class UnitKerjaDetailComponent implements OnInit {
    @Input() unitKerjaIdFromParent: string = ''
    @Input() enableEditMap?: boolean
    @Input() showBackButton?: boolean = true

    id: string = ''
    unitKerja: UnitKerja = new UnitKerja()
    instasi: Instansi = new Instansi()
    isUnitKerjaLoading$ = new BehaviorSubject<boolean>(true)
    isInstansiLoading$ = new BehaviorSubject<boolean>(false)
    wilayahName: string = ''
    isDeleted: boolean = false
    notFound: boolean = false

    totals = { userUnitKerja: null as number | null, jf: null as number | null }

    activeTab: DetailTab = 'user-unit-kerja'
    userUnitKerjaPagable: Pagable
    jfPagable: Pagable

    constructor(
        private apiService: ApiService,
        private handlerService: HandlerService,
        private activatedRoute: ActivatedRoute,
        private router: Router,
    ) {}

    backToList() {
        history.back()
    }

    ngOnInit(): void {
        this.id =
            this.unitKerjaIdFromParent || this.activatedRoute.snapshot.paramMap.get('id') || ''
        if (!this.id) {
            this.notFound = true
            this.isUnitKerjaLoading$.next(false)
            return
        }
        this.getDetailUnitKerja()
        this.getTotals()
        this.buildPagables()
    }

    setTab(tab: DetailTab) {
        this.activeTab = tab
    }

    openInstansi() {
        if (this.unitKerja.instansiId) {
            this.router.navigate([`/maintenance/instansi/${this.unitKerja.instansiId}`])
        }
    }

    getDetailUnitKerja() {
        this.apiService.getData(`/api/v1/unit_kerja/${this.id}`).subscribe({
            next: (response: any) => {
                this.unitKerja = new UnitKerja(response)
                this.isDeleted = !!response?.deleteFlag
                this.getInstasiDetail()
                this.getWilayahName(this.unitKerja.wilayahCode)
                this.isUnitKerjaLoading$.next(false)
            },
            error: () => {
                this.notFound = true
                this.handlerService.handleAlert('Error', 'Gagal mengambil data unit kerja')
                this.isUnitKerjaLoading$.next(false)
            },
        })
    }

    getInstasiDetail() {
        if (!this.unitKerja.instansiId) return
        this.isInstansiLoading$.next(true)
        this.apiService.getData(`/api/v1/instansi/${this.unitKerja.instansiId}`).subscribe({
            next: (response: any) => {
                this.instasi = new Instansi(response)
                this.isInstansiLoading$.next(false)
            },
            error: () => {
                this.handlerService.handleAlert('Error', 'Gagal mengambil data instansi')
                this.isInstansiLoading$.next(false)
            },
        })
    }

    getWilayahName(wilayahCode: string) {
        if (!wilayahCode) return
        this.apiService.getData(`/api/v1/wilayah`).subscribe({
            next: (response: any) => {
                this.wilayahName =
                    (response || []).find((item: any) => item.code === wilayahCode)?.name || '-'
            },
        })
    }

    private getTotals() {
        const total$ = (path: string) =>
            this.apiService.getData(`${path}&limit=1`).pipe(
                map((res: any) => (typeof res?.total === 'number' ? res.total : null)),
                catchError(() => of(null)),
            )

        forkJoin({
            userUnitKerja: total$(`/api/v1/user_unit_kerja/search?eq_unit_kerja_id=${this.id}`),
            jf: total$(`/api/v1/jf/search?eq_unit_kerja_id=${this.id}`),
        }).subscribe((totals) => (this.totals = totals))
    }

    private buildPagables() {
        this.userUnitKerjaPagable = new PagableBuilder(
            `/api/v1/user_unit_kerja/search?eq_unit_kerja_id=${this.id}`,
        )
            .addPrimaryColumn(new PrimaryColumnBuilder('NIP', 'nip').build())
            .addPrimaryColumn(new PrimaryColumnBuilder('Nama', 'name', ['user']).build())
            .addPrimaryColumn(new PrimaryColumnBuilder('Email', 'email', ['user']).build())
            .addActionColumn(
                new ActionColumnBuilder()
                    .setAction((user: any) => {
                        this.router.navigate([`/siap/user-unit-kerja/${user.nip}`])
                    }, 'info')
                    .withIcon('detail')
                    .build(),
            )
            .addFilter(
                new PageFilterBuilder('like').setProperty('nip').withField('NIP', 'text').build(),
            )
            .build()

        this.jfPagable = new PagableBuilder(`/api/v1/jf/search?eq_unit_kerja_id=${this.id}`)
            .addPrimaryColumn(new PrimaryColumnBuilder('NIP', 'nip').build())
            .addPrimaryColumn(new PrimaryColumnBuilder('Nama', 'name', ['user']).build())
            .addPrimaryColumn(
                new PrimaryColumnBuilder('Jabatan', 'jabatan|name', ['riwayatJabatan']).build(),
            )
            .addPrimaryColumn(
                new PrimaryColumnBuilder('Jenjang', 'jenjang|name', ['riwayatJabatan']).build(),
            )
            .addActionColumn(
                new ActionColumnBuilder()
                    .setAction((jf: any) => {
                        this.router.navigate([`/siap/user-jf/${jf.nip}`])
                    }, 'info')
                    .withIcon('detail')
                    .build(),
            )
            .addFilter(
                new PageFilterBuilder('like').setProperty('nip').withField('NIP', 'text').build(),
            )
            .build()
    }
}
