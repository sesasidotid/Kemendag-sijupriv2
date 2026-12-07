import { Injectable } from '@angular/core'
import { Instansi } from '../models/instansi.model'
import { catchError, map, Observable } from 'rxjs'
import { ApiService } from '../../base/services/api.service'
import { AlertService } from '../../base/services/alert.service'

export interface InstansiPayload {
    name: string
    description?: string
    instansiTypeCode?: string
    provinsiId?: number | string | null
    kabupatenId?: number | string | null
    kotaId?: number | string | null
}

export interface InstansiUsage {
    unitKerja: number
    userInstansi: number
    pesertaUkom: number
    jf: number
    canDelete: boolean
    canChangeTypeRegion: boolean
}

@Injectable({
    providedIn: 'root',
})
export class InstansiService {
    readonly BASE_PATH = '/api/v1/instansi'

    constructor(
        private apiService: ApiService,
        private alertService: AlertService,
    ) {}

    findAll(): Observable<Instansi[]> {
        return this.apiService.getData(this.BASE_PATH).pipe(
            map((response: any) => {
                return response.map(
                    (instansi: { [key: string]: any }) =>
                        new Instansi(instansi),
                )
            }),
            catchError((error) => {
                console.error('Error fetching data', error)
                throw error
            }),
        )
    }

    findById(instansiId: string): Observable<Instansi> {
        return this.apiService.getData(`${this.BASE_PATH}/${instansiId}`).pipe(
            map((response: any) => {
                return new Instansi(response)
            }),
            catchError((error) => {
                console.error('Error fetching data', error)
                throw error
            }),
        )
    }

    findByInstansiTypeCode(instansiTypeCode: string): Observable<Instansi[]> {
        return this.apiService
            .getData(`${this.BASE_PATH}/type/${instansiTypeCode}`)
            .pipe(
                map((response: any) => {
                    return response.map(
                        (instansi: { [key: string]: any }) =>
                            new Instansi(instansi),
                    )
                }),
                catchError((error) => {
                    console.error('Error fetching data', error)
                    throw error
                }),
            )
    }

    findByProvinsiId(provinsiId: number): Observable<Instansi[]> {
        return this.apiService
            .getData(`${this.BASE_PATH}/provinsi/${provinsiId}`)
            .pipe(
                map((response: any) => {
                    return response.map(
                        (instansi: { [key: string]: any }) =>
                            new Instansi(instansi),
                    )
                }),
                catchError((error) => {
                    console.error('Error fetching data', error)
                    throw error
                }),
            )
    }

    findByKabupatenKotaiId(kabupatenKotaId: number): Observable<Instansi[]> {
        return this.apiService
            .getData(`${this.BASE_PATH}/kab_kota/${kabupatenKotaId}`)
            .pipe(
                map((response: any) => {
                    return response.map(
                        (instansi: { [key: string]: any }) =>
                            new Instansi(instansi),
                    )
                }),
                catchError((error) => {
                    console.error('Error fetching data', error)
                    throw error
                }),
            )
    }

    save(payload: InstansiPayload): Observable<Instansi> {
        return this.apiService.postData(this.BASE_PATH, payload).pipe(
            map((response: any) => new Instansi(response)),
            catchError((error) => {
                this.alertService.showToast('Error', error?.error?.message || 'Gagal menyimpan instansi')
                throw error
            }),
        )
    }

    update(payload: InstansiPayload & { id: string }): Observable<Instansi> {
        return this.apiService.putData(this.BASE_PATH, payload).pipe(
            map((response: any) => new Instansi(response)),
            catchError((error) => {
                this.alertService.showToast('Error', error?.error?.message || 'Gagal memperbarui instansi')
                throw error
            }),
        )
    }

    findUsage(id: string): Observable<InstansiUsage> {
        return this.apiService.getData(`${this.BASE_PATH}/${id}/usage`).pipe(
            catchError((error) => {
                this.alertService.showToast('Error', error?.error?.message || 'Gagal memeriksa pemakaian instansi')
                throw error
            }),
        )
    }

    delete(id: string): Observable<void> {
        return this.apiService.deleteData(`${this.BASE_PATH}/${id}`).pipe(
            catchError((error) => {
                this.alertService.showToast('Error', error?.error?.message || 'Gagal menghapus instansi')
                throw error
            }),
        )
    }
}
