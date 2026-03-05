import { Component, inject, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { Router } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatToolbarModule } from '@angular/material/toolbar';
import { finalize } from 'rxjs';
import { AuthService } from '../../auth/auth.service';
import { ProfileApiService, ProfileUser } from '../../profile/profile-api.service';

@Component({
  selector: 'app-profile',
  standalone: true,
  imports: [MatButtonModule, MatCardModule, MatToolbarModule],
  templateUrl: './profile.component.html',
  styleUrl: './profile.component.css'
})
export class ProfileComponent {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly profileApi = inject(ProfileApiService);

  readonly authState = this.auth.authState;
  readonly isRefreshing = signal(false);
  readonly isLoadingUser = signal(false);
  readonly statusMessage = signal<string | null>(null);
  readonly user = signal<ProfileUser | null>(null);

  constructor() {
    this.loadProfile();
  }

  atualizarToken(): void {
    this.isRefreshing.set(true);
    this.statusMessage.set(null);
    this.auth
      .refresh()
      .pipe(finalize(() => this.isRefreshing.set(false)))
      .subscribe({
        next: () => this.statusMessage.set('Token atualizado com sucesso.'),
        error: () => this.statusMessage.set('Não foi possível atualizar o token.')
      });
  }

  recarregarPerfil(): void {
    this.loadProfile();
  }

  sair(): void {
    this.auth.signOut();
    this.router.navigateByUrl('/');
  }

  private loadProfile(): void {
    this.isLoadingUser.set(true);
    this.statusMessage.set(null);
    this.profileApi
      .getMe()
      .pipe(finalize(() => this.isLoadingUser.set(false)))
      .subscribe({
        next: (user) => this.user.set(user),
        error: (error: unknown) => {
          this.user.set(null);
          if (error instanceof HttpErrorResponse) {
            if (error.status === 0) {
              this.statusMessage.set(
                'Falha de conexão/CORS com o microserviço de perfil. Verifique liberação de origem no backend.',
              );
              return;
            }
            this.statusMessage.set(`Não foi possível carregar perfil (HTTP ${error.status}).`);
            return;
          }
          this.statusMessage.set('Não foi possível carregar seus dados do serviço de perfil.');
        },
      });
  }
}
