import { Component, EventEmitter, OnInit, Output } from '@angular/core'
import { CommonModule } from '@angular/common'
import {
    FormControl,
    FormGroup,
    ReactiveFormsModule,
    Validators,
} from '@angular/forms'
import { ApiService } from '../../../modules/base/services/api.service'
import { HandlerService } from '../../../modules/base/services/handler.service'
import { InstansiService } from '../../../modules/maintenance/services/instansi.service'
import { InstansiType } from '../../../modules/maintenance/models/instansi-type.model'

/** Hanya tipe ini yang ditambah manual; instansi daerah dibuat otomatis dari menu Provinsi / Kab-Kota. */
const MANUAL_TYPES = ['IT1', 'IT2']

@Component({
    selector: 'app-instasi-add',
    standalone: true,
    imports: [CommonModule, ReactiveFormsModule],
    templateUrl: './instasi-add.component.html',
    styleUrl: './instasi-add.component.scss',
})
export class InstasiAddComponent implements OnInit {
    @Output() changeTabActive: EventEmitter<void> = new EventEmitter()

    form: FormGroup
    instansiTypeList: InstansiType[] = []
    isSubmitting: boolean = false

    constructor(
        private apiService: ApiService,
        private instansiService: InstansiService,
        private handlerService: HandlerService,
    ) {}

    ngOnInit() {
        this.form = new FormGroup({
            name: new FormControl('', [Validators.required, Validators.maxLength(255)]),
            instansiTypeCode: new FormControl('', Validators.required),
            description: new FormControl(''),
        })
        this.getInstansiTypeList()
    }

    getInstansiTypeList() {
        this.apiService.getData('/api/v1/instansi_type').subscribe({
            next: (response: any[]) => {
                this.instansiTypeList = (response || [])
                    .map((item) => new InstansiType(item))
                    .filter((item) => MANUAL_TYPES.includes(item.code))
            },
            error: () => this.handlerService.handleAlert('Error', 'Gagal memuat tipe instansi'),
        })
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
        this.isSubmitting = true
        const value = this.form.value
        this.instansiService
            .save({
                name: value.name.trim(),
                instansiTypeCode: value.instansiTypeCode,
                description: value.description?.trim() || undefined,
            })
            .subscribe({
                next: () => {
                    this.isSubmitting = false
                    this.handlerService.handleAlert('Success', 'Instansi berhasil ditambahkan')
                    this.form.reset({ name: '', instansiTypeCode: '', description: '' })
                    this.changeTabActive.emit()
                },
                error: () => (this.isSubmitting = false),
            })
    }
}
