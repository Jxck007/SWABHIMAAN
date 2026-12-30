import ExpoModulesCore
import PhotosUI
import UniformTypeIdentifiers

private final class PhotoDelegate: NSObject, PHPickerViewControllerDelegate,
  UIImagePickerControllerDelegate, UINavigationControllerDelegate {
  var promise: Promise?

  func finish(_ data: Data?) {
    defer { promise = nil }
    guard let data else { promise?.resolve("photoError"); return }
    promise?.resolve(data.count > 5 * 1024 * 1024 ? "large" : data.base64EncodedString())
  }

  func cancel(_ picker: UIViewController) {
    picker.dismiss(animated: true)
    promise?.resolve(nil)
    promise = nil
  }

  func picker(_ picker: PHPickerViewController, didFinishPicking results: [PHPickerResult]) {
    guard let provider = results.first?.itemProvider else { cancel(picker); return }
    picker.dismiss(animated: true)
    guard let type = [UTType.jpeg, UTType.png].first(where: {
      provider.hasItemConformingToTypeIdentifier($0.identifier)
    }) else { promise?.resolve("format"); promise = nil; return }
    provider.loadDataRepresentation(forTypeIdentifier: type.identifier) { data, _ in
      DispatchQueue.main.async { self.finish(data) }
    }
  }

  func imagePickerControllerDidCancel(_ picker: UIImagePickerController) { cancel(picker) }
  func imagePickerController(_ picker: UIImagePickerController,
    didFinishPickingMediaWithInfo info: [UIImagePickerController.InfoKey: Any]) {
    picker.dismiss(animated: true)
    finish((info[.originalImage] as? UIImage)?.jpegData(compressionQuality: 0.95))
  }
}

public final class AadhaarPhotoModule: Module {
  private let delegate = PhotoDelegate()
  public func definition() -> ModuleDefinition {
    Name("AadhaarPhoto")
    AsyncFunction("choose") { (camera: Bool, promise: Promise) in
      guard self.delegate.promise == nil,
            let presenter = self.appContext?.utilities?.currentViewController() else {
        promise.resolve("photoError"); return
      }
      if camera {
        guard UIImagePickerController.isSourceTypeAvailable(.camera),
              Bundle.main.object(forInfoDictionaryKey: "NSCameraUsageDescription") != nil else {
          promise.resolve("photoError"); return
        }
        let picker = UIImagePickerController()
        picker.sourceType = .camera
        picker.delegate = self.delegate
        self.delegate.promise = promise
        presenter.present(picker, animated: true)
      } else {
        var config = PHPickerConfiguration()
        config.filter = .images
        config.preferredAssetRepresentationMode = .current
        let picker = PHPickerViewController(configuration: config)
        picker.delegate = self.delegate
        self.delegate.promise = promise
        presenter.present(picker, animated: true)
      }
    }.runOnQueue(.main)
  }
}
