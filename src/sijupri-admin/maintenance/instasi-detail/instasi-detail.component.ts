import { Component, Input, OnInit } from '@angular/core'
import { CommonModule } from '@angular/common'
import { ActivatedRoute, Router } from '@angular/router'
import { forkJoin, of } from 'rxjs'
import { catchError, map } from 'rxjs/operators'
import { ApiService } from '../../../modules/base/services/api.service'
import { HandlerService } from '../../../modules/base/services/handler.service'
import { PagableComponent } from '../../../modules/base/components/pagable/pagable.component'
import { Pagable } from '../../../modules/base/commons/pagable/pagable'
import {
    ActionColumnBuilder,
    PagableBuilder,
    PageFilterBuilder,
    PrimaryColumnBuilder,
} from '../../../modules/base/commons/pagable/pagable-builder'
import { Instansi } from '../../../modules/maintenance/models/instansi.model'

type DetailTab = 'unit-kerja' | 'user-instansi' | 'jf'

/** Tipe instansi daerah dan wilayah yang wajib dimilikinya. */
const REQUIRED_REGION: { [type: string]: 'provinsi' | 'kabupaten' | 'kota' } = {
    IT3: 'provinsi',
    IT4: 'kabupaten',
    IT5: 'kota',
}

@Component({
    selector: 'app-instasi-detail',
    standalone: true,
    imports: [CommonModule, PagableComponent],
    templateUrl: './instasi-detail.component.html',
    styleUrl: './instasi-detail.component.scss',
})
export class InstasiDetailComponent implements OnInit {
    @Input() showBackButton: boolean = true

    id: string = ''
    instansi: Instansi = new Instansi()
    description: string = ''
    isDeleted: boolean = false
    instansiTypeName: string = '-'
    provinsiName: string = '-'
    kabKotaName: string = '-'

    isLoading: boolean = true
    notFound: boolean = false

    totals = { unitKerja: null as number | null, userInstansi: null as number | null, jf: null as number | null }

    activeTab: DetailTab = 'unit-kerja'
    unitKerjaPagable: Pagable
    userInstansiPagable: Pagable
    jfPagable: Pagable

    constructor(
        private apiService: ApiService,
        private handlerService: HandlerService,
        private activatedRoute: ActivatedRoute,
        private router: Router,
    ) {}

    ngOnInit(): void {
        this.id = this.activatedRoute.snapshot.paramMap.get('id') || ''
        if (!this.id) {
            this.notFound = true
            this.isLoading = false
            return
        }
        this.getInstansiDetail()
        this.getTotals()
        this.buildPagables()
    }

    backToList() {
        history.back()
    }

    setTab(tab: DetailTab) {
        this.activeTab = tab
    }

    /** Wilayah yang wajib untuk tipe instansi ini belum terisi. */
    get missingRegion(): string | null {
        const required = REQUIRED_REGION[this.instansi.instansiTypeCode]
        if (!required) return null
        const filled = {
            provinsi: this.instansi.provinsiId,
            kabupaten: this.instansi.kabupatenId,
            kota: this.instansi.kotaId,
        }[required]
        return filled ? null : required
    }

    get isRegional(): boolean {
        return !!REQUIRED_REGION[this.instansi.instansiTypeCode]
    }

    get kabKotaLabel(): string {
        if (this.instansi.instansiTypeCode === 'IT5' || this.instansi.kotaId) return 'Kota'
        return 'Kabupaten'
    }

    private getInstansiDetail() {
        this.apiService.getData(`/api/v1/instansi/${this.id}`).subscribe({
            next: (response: any) => {
                this.instansi = new Instansi(response)
                this.description = response?.description || ''
                this.isDeleted = !!response?.deleteFlag
                this.isLoading = false
                this.getReferenceNames()
            },
            error: () => {
                this.isLoading = false
                this.notFound = true
                this.handlerService.handleAlert('Error', 'Gagal mengambil data instansi')
            },
        })
    }

    private getReferenceNames() {
        const name$ = (path: string | null) =>
            path
                ? this.apiService.getData(path).pipe(
                      map((res: any) => res?.name || '-'),
                      catchError(() => of('-')),
                  )
                : of('-')

        const kabKotaId = this.instansi.kabupatenId || this.instansi.kotaId

        forkJoin({
            type: name$(
                this.instansi.instansiTypeCode
                    ? `/api/v1/instansi_type/${this.instansi.instansiTypeCode}`
                    : null,
            ),
            provinsi: name$(
                this.instansi.provinsiId ? `/api/v1/provinsi/${this.instansi.provinsiId}` : null,
            ),
            kabKota: name$(kabKotaId ? `/api/v1/kab_kota/${kabKotaId}` : null),
        }).subscribe(({ type, provinsi, kabKota }) => {
            this.instansiTypeName = type
            this.provinsiName = provinsi
            this.kabKotaName = kabKota
        })
    }

    private getTotals() {
        const total$ = (path: string) =>
            this.apiService.getData(`${path}&limit=1`).pipe(
                map((res: any) => (typeof res?.total === 'number' ? res.total : null)),
                catchError(() => of(null)),
            )

        forkJoin({
            unitKerja: total$(`/api/v1/unit_kerja/search?eq_instansi_id=${this.id}`),
            userInstansi: total$(`/api/v1/user_instansi/search?eq_instansi_id=${this.id}`),
            jf: total$(`/api/v1/jf/search?eq_instansi_id=${this.id}`),
        }).subscribe((totals) => (this.totals = totals))
    }

    private buildPagables() {
        this.unitKerjaPagable = new PagableBuilder(
            `/api/v1/unit_kerja/search?eq_instansi_id=${this.id}`,
        )
            .addPrimaryColumn(new PrimaryColumnBuilder('Nama', 'name').build())
            .addPrimaryColumn(new PrimaryColumnBuilder('Telp', 'phone').build())
            .addPrimaryColumn(new PrimaryColumnBuilder('Alamat', 'alamat').build())
            .addActionColumn(
                new ActionColumnBuilder()
                    .setAction((unitKerja: any) => {
                        this.router.navigate([`/maintenance/unit-kerja/${unitKerja.id}`])
                    }, 'info')
                    .withIcon('detail')
                    .build(),
            )
            .addFilter(
                new PageFilterBuilder('like').setProperty('name').withField('Nama', 'text').build(),
            )
            .build()

        this.userInstansiPagable = new PagableBuilder(
            `/api/v1/user_instansi/search?eq_instansi_id=${this.id}`,
        )
            .addPrimaryColumn(new PrimaryColumnBuilder('NIP', 'nip').build())
            .addPrimaryColumn(new PrimaryColumnBuilder('Nama', 'name', ['user']).build())
            .addPrimaryColumn(new PrimaryColumnBuilder('Email', 'email', ['user']).build())
            .addActionColumn(
                new ActionColumnBuilder()
                    .setAction((user: any) => {
                        this.router.navigate([`/siap/user-instansi/${user.nip}`])
                    }, 'info')
                    .withIcon('detail')
                    .build(),
            )
            .build()

        this.jfPagable = new PagableBuilder(`/api/v1/jf/search?eq_instansi_id=${this.id}`)
            .addPrimaryColumn(new PrimaryColumnBuilder('NIP', 'nip').build())
            .addPrimaryColumn(new PrimaryColumnBuilder('Nama', 'name', ['user']).build())
            .addPrimaryColumn(new PrimaryColumnBuilder('Unit Kerja', 'name', ['unitKerja']).build())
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
            .build()
    }
}
