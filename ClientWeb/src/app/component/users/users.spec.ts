import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { UsersComponent } from './users';
import { UsersService } from '../../services/users.service';
import { NotificationService } from '../../services/notification.service';
import { ConfirmDialogService } from '../../services/confirm-dialog.service';

describe('UsersComponent — recherche en temps réel', () => {
  let fixture: ComponentFixture<UsersComponent>;
  let mockUsersService: { listUsers: ReturnType<typeof vi.fn> };

  beforeEach(async () => {
    vi.useFakeTimers();

    mockUsersService = {
      listUsers: vi.fn().mockReturnValue(
        of({
          items: [],
          meta: { page: 1, limit: 10, total: 0, totalPages: 1 },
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
