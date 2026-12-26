import { TestBed } from '@angular/core/testing';

import { TranslateService } from '@ngx-translate/core';

import { Bean } from '../../../classes/bean/bean';
import { Settings } from '../../../classes/settings/settings';
import { UIAlert } from '../../uiAlert';
import { UIFileHelper } from '../../uiFileHelper';
import { UIImage } from '../../uiImage';
import { UILog } from '../../uiLog';
import { UISettingsStorage } from '../../uiSettingsStorage';
import { CameraOcrService } from '../camera-ocr.service';
import { CloudAIBeanImportService } from '../cloud-ai-bean-import.service';
import { CloudFieldExtractionService } from '../cloud-field-extraction.service';
import { OcrMetadataService } from '../ocr-metadata.service';

// 1x1 pixel. A PNG, like photos pasted from the clipboard
const PHOTO =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

describe('CloudAIBeanImportService', () => {
  let service: CloudAIBeanImportService;
  let settings: Settings;
  let camera: jasmine.SpyObj<CameraOcrService>;
  let extraction: jasmine.SpyObj<CloudFieldExtractionService>;
  let uiImage: jasmine.SpyObj<UIImage>;
  let uiAlert: jasmine.SpyObj<UIAlert>;

  beforeEach(() => {
    settings = new Settings();
    settings.cloud_ai_send_photos = true;
    camera = jasmine.createSpyObj('CameraOcrService', [
      'capturePhoto',
      'captureAndOcr',
      'ocrFromPhotoPaths',
      'cleanupPhotos',
    ]);
    extraction = jasmine.createSpyObj('CloudFieldExtractionService', [
      'extractAllFields',
    ]);
    extraction.extractAllFields.and.resolveTo(new Bean());
    uiImage = jasmine.createSpyObj('UIImage', ['saveBase64Photo']);
    uiImage.saveBase64Photo.and.resolveTo('photo_1.jpg');
    uiAlert = jasmine.createSpyObj('UIAlert', [
      'hideLoadingSpinner',
      'setLoadingSpinnerMessage',
      'showMessage',
    ]);
    TestBed.configureTestingModule({
      providers: [
        { provide: UIAlert, useValue: uiAlert },
        { provide: UIImage, useValue: uiImage },
        {
          provide: UILog,
          useValue: jasmine.createSpyObj('UILog', ['log', 'error']),
        },
        {
          provide: UISettingsStorage,
          useValue: { getSettings: () => settings },
        },
        {
          provide: TranslateService,
          useValue: { instant: (key: string) => key },
        },
        { provide: OcrMetadataService, useValue: {} },
        { provide: CameraOcrService, useValue: camera },
        { provide: CloudFieldExtractionService, useValue: extraction },
        {
          provide: UIFileHelper,
          useValue: { readInternalFileAsBase64: () => Promise.resolve(PHOTO) },
        },
      ],
    });
    service = TestBed.inject(CloudAIBeanImportService);
  });

  it('should send the captured photo and attach it to the bean', async () => {
    // Arrange
    camera.capturePhoto.and.resolveTo(PHOTO);

    // Act
    const bean = await service.captureAndExtractBeanData();

    // Assert
    const [sentPhoto] = (
      extraction.extractAllFields.calls.mostRecent().args[0] as {
        photos: string[];
      }
    ).photos;
    expect(uiImage.saveBase64Photo).toHaveBeenCalledOnceWith(sentPhoto);
    expect(bean?.attachments).toEqual(['photo_1.jpg']);
    expect(camera.captureAndOcr).not.toHaveBeenCalled();
  });

  it('should not leave a photo or spinner behind when the model fails', async () => {
    // Arrange
    camera.capturePhoto.and.resolveTo(PHOTO);
    extraction.extractAllFields.and.rejectWith(new Error('no network'));

    // Act
    await expectAsync(service.captureAndExtractBeanData()).toBeRejected();

    // Assert
    expect(uiImage.saveBase64Photo).not.toHaveBeenCalled();
    expect(uiAlert.hideLoadingSpinner).toHaveBeenCalled();
  });

  it('should stop when no photo was taken', async () => {
    // Arrange
    camera.capturePhoto.and.resolveTo(null);

    // Act
    const bean = await service.captureAndExtractBeanData();

    // Assert
    expect(bean).toBeNull();
    expect(extraction.extractAllFields).not.toHaveBeenCalled();
  });

  it('should send several photos and keep them when they should be attached', async () => {
    // Act
    const result = await service.extractBeanDataFromImages(['a', 'b'], true);

    // Assert
    expect(extraction.extractAllFields).toHaveBeenCalledOnceWith({
      photos: [jasmine.any(String), jasmine.any(String)],
    });
    expect(result?.attachmentPaths).toEqual(['a', 'b']);
    expect(camera.cleanupPhotos).not.toHaveBeenCalled();
    expect(camera.ocrFromPhotoPaths).not.toHaveBeenCalled();
  });

  it('should delete several photos when they should not be attached', async () => {
    // Act
    const result = await service.extractBeanDataFromImages(['a', 'b'], false);

    // Assert
    expect(result?.attachmentPaths).toBeUndefined();
    expect(camera.cleanupPhotos).toHaveBeenCalledOnceWith(['a', 'b']);
  });

  it('should use OCR when the setting is off', async () => {
    // Arrange
    settings.cloud_ai_send_photos = false;
    camera.captureAndOcr.and.resolveTo(null);
    camera.ocrFromPhotoPaths.and.resolveTo({ ocrResults: [], rawTexts: [] });

    // Act
    await service.captureAndExtractBeanData();
    await service.extractBeanDataFromImages(['a'], true);

    // Assert
    expect(camera.captureAndOcr).toHaveBeenCalled();
    expect(camera.ocrFromPhotoPaths).toHaveBeenCalled();
    expect(extraction.extractAllFields).not.toHaveBeenCalled();
  });
});
