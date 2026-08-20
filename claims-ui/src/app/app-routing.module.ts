import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { BulkClaimListComponent } from './bulk-claim-list/bulk-claim-list.component';

const routes: Routes = [
  { path: '', component: BulkClaimListComponent },
  { path: 'home/BulkClaimList', component: BulkClaimListComponent },
  { path: 'home/MyDashboard', component: BulkClaimListComponent },
  { path: 'home/MyclaimsDashboard', component: BulkClaimListComponent },
  { path: '**', redirectTo: '' }
];

@NgModule({
  imports: [RouterModule.forRoot(routes)],
  exports: [RouterModule]
})
export class AppRoutingModule { }
