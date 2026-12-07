import { Component, EventEmitter, Input, OnInit, Output } from '@angular/core'
import { CommonModule } from '@angular/common'
import {
    FormControl,
    FormGroup,
    ReactiveFormsModule,
    Validators,
} from '@angular/forms'
import { forkJoin, of } from 'rxjs'
import { catchError, map } from 'rxjs/operators'
import { ApiService } from '../../../modules/base/services/api.service'
import { HandlerService } from '../../../modules/base/services/handler.service'
import { ConfirmationService } from '../../../modules/base/services/confirmation.service'
import {
    InstansiPayload,
    InstansiService,
} from '../../../modules/maintenance/services/instansi.service'
import { Instansi } from '../../../modules/maintenance/models/instansi.model'

type RegionKind = 'provinsi' | 'kabupaten' | 'kota'

const REGION_BY_TYPE: { [type: string]: RegionKind } = {
    IT3: 'provinsi',
    IT4: 'kabupaten',
    IT5: 'kota',
}

interface Option {
    id: number
    name: string
}

/**
 * Edit instansi: nama dan deskripsi selalu bisa diubah.
 * Tipe tidak diubah dari form ini. Wilayah hanya bisa dipilih bila masih kosong
 * (melengkapi instansi daerah yang belum punya wilayah).
 */
@Component({
    selector: 'app-instasi-update',
    standalone: true,
    imports: [CommonModule, ReactiveFormsModule],
    templateUrl: './instasi-update.component.html',
    styleUrl: './instasi-update.component.scss',
})
export class InstasiUpdateComponent implements OnInit {
    @Input() id: string
    @Output() submitComplete = new EventEmitter<void>()

    form: FormGroup
    instansi: Instansi = new Instansi()
    isLoading: boolean = true
    isSubmitting: boolean = false

    instansiTypeName: string = '-'
    provinsiName: string = '-'
    kabKotaName: string = '-'

    /** Jenis wilayah wajib untuk tipe ini (null untuk IT1/IT2). */
    regionKind: RegionKind | null = null
    /** Wilayah wajib belum terisi, sehingga harus dipilih sebelum menyimpan. */
    needsRegion: boolean = false

    provinsiList: Option[] = []
    kabKotaList: Option[] = []

    constructor(
        private apiService: ApiService,
        private instansiService: InstansiService,
        private handlerService: HandlerService,
        private confirmationService: ConfirmationService,
    ) {}

    ngOnInit(): void {
        this.form = new FormGroup({
            name: new FormControl('', [Validators.required, Validators.maxLength(255)]),
            description: new FormControl(''),
            provinsiId: new FormControl(''),
            kabKotaId: new FormControl(''),
        })
        if (this.id) this.loadInstansi()
    }

    private loadInstansi() {
        this.apiService.getData(`/api/v1/instansi/${this.id}`).subscribe({
            next: (response: any) => {
                this.instansi = new Instansi(response)
                this.form.patchValue({
                    name: this.instansi.name,
                    description: response?.description || '',
                })
                this.regionKind = REGION_BY_TYPE[this.instansi.instansiTypeCode] || null
                this.needsRegion = this.regionKind !== null && !this.currentMainRegionId()
                this.configureRegionValidators()
                this.loadReferenceNames()
                if (this.needsRegion) this.loadProvinsiList()
                this.isLoading = false
            },
            error: () => {
                this.isLoading = false
                this.handlerService.handleAlert('Error', 'Gagal memuat data instansi')
            },
        })
    }

    private currentMainRegionId(): string | null {
        switch (this.regionKind) {
            case 'provinsi':
                return this.instansi.provinsiId
            case 'kabupaten':
                return this.instansi.kabupatenId
            case 'kota':
                return this.instansi.kotaId
            default:
                return null
        }
    }

    private configureRegionValidators() {
        const provinsi = this.form.get('provinsiId')
        const kabKota = this.form.get('kabKotaId')
        provinsi.setValidators(this.needsRegion ? Validators.required : null)
        kabKota.setValidators(
            this.needsRegion && this.regionKind !== 'provinsi' ? Validators.required : null,
        )
        provinsi.updateValueAndValidity()
        kabKota.updateValueAndValidity()
    }

    private loadReferenceNames() {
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

    private loadProvinsiList() {
        this.apiService.getData('/api/v1/provinsi').subscribe({
            next: (response: any[]) => {
                this.provinsiList = (response || [])
                    .map((p) => ({ id: p.id, name: p.name }))
                    .sort((a, b) => a.name.localeCompare(b.name))
            },
            error: () => this.handlerService.handleAlert('Error', 'Gagal memuat daftar provinsi'),
        })
    }

    onProvinsiChange() {
        this.form.patchValue({ kabKotaId: '' })
        this.kabKotaList = []
        const provinsiId = this.form.value.provinsiId
        if (!provinsiId || this.regionKind === 'provinsi') return
        const type = this.regionKind === 'kabupaten' ? 'KABUPATEN' : 'KOTA'
        this.apiService.getData(`/api/v1/kab_kota/type/${type}/${provinsiId}`).subscribe({
            next: (response: any[]) => {
                this.kabKotaList = (response || [])
                    .map((k) => ({ id: k.id, name: k.name }))
                    .sort((a, b) => a.name.localeCompare(b.name))
            },
            error: () =>
                this.handlerService.handleAlert('Error', 'Gagal memuat daftar kabupaten/kota'),
        })
    }

    get kabKotaLabel(): string {
        return this.regionKind === 'kota' || this.instansi.kotaId ? 'Kota' : 'Kabupaten'
    }

    isInvalid(control: string): boolean {
        const c = this.form.get(control)
        return !!c && c.invalid && (c.dirty || c.touched)
    }

    submit() {
        if (this.form.invalid || this.isSubmitting) {
            this.form.markAllAsTouched()
            return
        }

        const value = this.form.value
        const payload: InstansiPayload & { id: string } = {
            id: this.instansi.id,
            name: value.name.trim(),
            description: value.description?.trim() || undefined,
        }
        if (this.needsRegion) {
            if (this.regionKind === 'provinsi') payload.provinsiId = Number(value.provinsiId)
            if (this.regionKind === 'kabupaten') payload.kabupatenId = Number(value.kabKotaId)
            if (this.regionKind === 'kota') payload.kotaId = Number(value.kabKotaId)
        }

        this.confirmationService.open(false).subscribe((result) => {
            if (!result.confirmed) return
            this.isSubmitting = true
            this.instansiService.update(payload).subscribe({
                next: () => {
                    this.isSubmitting = false
                    this.handlerService.handleAlert('Success', 'Instansi berhasil diperbarui')
                    this.submitComplete.emit()
                },
                error: () => (this.isSubmitting = false),
            })
        })
    }
}
