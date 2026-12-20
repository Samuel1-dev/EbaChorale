import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { UsersComponent } from './users';
import { UsersService } from '../../services/users.service';
import { NotificationService } from '../../services/notification.service';
import { ConfirmDialogService } from '../../services/confirm-dialog.service';

describe('UsersComponent — liste des comptes et recherche en temps réel', () => {
  let fixture: ComponentFixture<UsersComponent>;
  let mockUsersService: { listUsers: ReturnType<typeof vi.fn> };

  beforeEach(async () => {
    vi.useFakeTimers();

    mockUsersService = {
      listUsers: vi.fn().mockReturnValue(
        of({
          items: [
            {
              id: 'u-1',
              firstName: 'Osée',
              lastName: 'Prego1',
              email: 'prego1@gmail.com',
              phone: '+22890000001',
              gender: 'MALE',
              isEmailVerified: true,
              isSuperAdmin: false,
              status: 'ACTIVE',
              lastLoginAt: null,
              createdAt: new Date().toISOString(),
              _count: { memberships: 1 },
              memberships: [
                {
                  id: 'm-1',
                  role: 'PRESIDENT',
                  status: 'ACTIVE',
                  choir: {
                    id: 'choir-uuid-1',
                    code: 'FILS_D_ASAPH',
                    name: "Fils d'asaph",
                  },
                  profile: null,
                },
              ],
            },
          ],
          meta: { page: 1, limit: 15, total: 1, totalPages: 1 },
        }),
      ),
    };

    await TestBed.configureTestingModule({
      imports: [UsersComponent],
      providers: [
        provideRouter([]),
        { provide: UsersService, useValue: mockUsersService },
        {
          provide: NotificationService,
          useValue: { success: vi.fn(), error: vi.fn(), info: vi.fn() },
        },
        {
          provide: ConfirmDialogService,
          useValue: { confirm: vi.fn().mockResolvedValue(false) },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(UsersComponent);
    fixture.detectChanges();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('affiche le nom de la chorale et le rôle sans bouton Modifier', () => {
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain("Fils d'asaph");
    expect(text).toContain('Président');
    expect(text).not.toContain('choir-uuid-1');

    const buttons = Array.from(
      fixture.nativeElement.querySelectorAll('.table-actions button') as NodeListOf<HTMLButtonElement>,
    ).map((b) => b.textContent?.trim());

    expect(buttons).toEqual(['Désactiver', 'Supprimer']);
  });

  it('envoie automatiquement la requête de recherche au fur et à mesure de la saisie', async () => {
    expect(mockUsersService.listUsers).toHaveBeenCalledTimes(1);

    const searchInput = fixture.nativeElement.querySelector(
      'input[formcontrolname="search"]',
    ) as HTMLInputElement;
    searchInput.value = 'Sam';
    searchInput.dispatchEvent(new Event('input'));

    await vi.advanceTimersByTimeAsync(260);
    fixture.detectChanges();

    expect(mockUsersService.listUsers).toHaveBeenCalledWith({
      page: 1,
      limit: 15,
      search: 'Sam',
      status: '',
    });
  });
});
